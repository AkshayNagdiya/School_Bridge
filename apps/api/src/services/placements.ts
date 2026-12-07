import { prisma } from '../config/db';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';
import { emailTemplate, sendEmail } from '../utils/email';
import { invoiceNumber } from '../utils/ids';
import { notifyAdmins, notifySchoolAdmins } from '../utils/notify';
import { generateOpaqueToken, hashToken } from '../utils/token';
import { fileExists } from '../utils/storage';
import { computePlacementFee } from './placementFees';
import { debitWallet } from './wallet';

export interface HireInput {
  applicationId: string;
  schoolId: string;
  userId: string;
  annualCtcPaise?: bigint | null;
  offerLetterKey?: string | null;
  joiningDate?: Date | null;
  notes?: string | null;
}

export async function hasAcceptedSchoolAgreement(schoolId: string): Promise<boolean> {
  const row = await prisma.agreementAcceptance.findFirst({
    where: { schoolId, type: 'SCHOOL_TOS' },
    orderBy: { acceptedAt: 'desc' },
  });
  return Boolean(row);
}

export async function hasAcceptedVendorAgreement(vendorId: string): Promise<boolean> {
  const row = await prisma.agreementAcceptance.findFirst({
    where: { vendorId, type: 'VENDOR_TOS' },
    orderBy: { acceptedAt: 'desc' },
  });
  return Boolean(row);
}

export async function declarePlacement(input: HireInput) {
  const application = await prisma.application.findFirst({
    where: { id: input.applicationId, schoolId: input.schoolId },
  });
  if (!application) throw ApiError.notFound('APPLICATION_NOT_FOUND');
  if (['REJECTED', 'WITHDRAWN'].includes(application.status)) {
    throw ApiError.badRequest('APPLICATION_CLOSED', 'A rejected or withdrawn application cannot be hired');
  }
  if (input.annualCtcPaise == null || input.annualCtcPaise <= 0n) {
    throw ApiError.badRequest('CTC_REQUIRED', 'Annual CTC is required to record a placement and calculate the fee');
  }
  if (input.annualCtcPaise < 100000n || input.annualCtcPaise > 1_000_000_000_00n) {
    throw ApiError.badRequest('CTC_INVALID', 'Annual CTC looks invalid. Please confirm the amount.');
  }
  if (!input.offerLetterKey || !input.offerLetterKey.startsWith('documents/') || !fileExists(input.offerLetterKey)) {
    throw ApiError.badRequest('OFFER_LETTER_REQUIRED', 'Upload the signed offer letter before recording the hire');
  }
  const existing = await prisma.placement.findUnique({ where: { applicationId: application.id } });
  if (existing) throw ApiError.conflict('ALREADY_HIRED', 'This candidate has already been declared as hired');

  const vacancy = await prisma.vacancy.findUnique({ where: { id: application.vacancyId } });
  const computed = await computePlacementFee(input.schoolId, input.annualCtcPaise, vacancy?.department ?? vacancy?.subject ?? null);
  const token = generateOpaqueToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const dueDate = new Date(Date.now() + 12 * 24 * 60 * 60 * 1000);

  const result = await prisma.$transaction(async (tx) => {
    const placement = await tx.placement.create({
      data: {
        applicationId: application.id,
        vacancyId: application.vacancyId,
        schoolId: input.schoolId,
        candidateName: application.name,
        candidateEmail: application.email,
        candidatePhone: application.phone,
        annualCtcPaise: input.annualCtcPaise ?? null,
        feePaise: computed.feePaise,
        gstPaise: computed.gstPaise,
        totalPaise: computed.totalPaise,
        status: 'DECLARED',
        offerLetterKey: input.offerLetterKey ?? null,
        joiningDate: input.joiningDate ?? null,
        schoolConfirmedAt: new Date(),
        confirmationTokenHash: tokenHash,
        confirmationExpiresAt: expiresAt,
        notes: input.notes ?? null,
        declaredBy: input.userId,
      },
    });

    const wallet = await tx.schoolWallet.upsert({
      where: { schoolId: input.schoolId },
      create: { schoolId: input.schoolId, balancePaise: 0n },
      update: {},
    });

    let paid = false;
    if (wallet.balancePaise >= computed.totalPaise) {
      await debitWallet(
        tx,
        input.schoolId,
        computed.totalPaise,
        `Placement fee for ${application.name}`,
        input.userId,
        `placement:${placement.id}`,
      );
      paid = true;
    }

    const invoice = await tx.placementInvoice.create({
      data: {
        invoiceNo: invoiceNumber(),
        placementId: placement.id,
        schoolId: input.schoolId,
        subtotalPaise: computed.feePaise,
        taxPaise: computed.gstPaise,
        totalPaise: computed.totalPaise,
        status: paid ? 'PAID' : 'ISSUED',
        dueDate: paid ? null : dueDate,
        paidAt: paid ? new Date() : null,
        method: paid ? 'WALLET' : null,
      },
    });

    const updatedPlacement = await tx.placement.update({
      where: { id: placement.id },
      data: { invoiceId: invoice.id, status: paid ? 'PAID' : 'INVOICED' },
    });

    await tx.application.update({
      where: { id: application.id },
      data: { status: 'HIRED', hireDeclaredAt: new Date() },
    });
    await tx.applicationHistory.create({
      data: {
        applicationId: application.id,
        status: 'HIRED',
        note: `Hire declared. Placement fee ${paid ? 'paid from wallet' : 'invoice issued'}.`,
        changedBy: input.userId,
      },
    });

    return { placement: updatedPlacement, invoice, paid };
  });

  const confirmUrl = `${env.clientUrls[0] ?? 'http://localhost:5173'}/confirm-hire?token=${token}`;
  await sendEmail(
    application.email,
    'Please confirm your appointment',
    emailTemplate(
      'Confirm your appointment',
      `<p>Hello ${application.name},</p><p>A school declared you as hired for <strong>${vacancy?.title ?? 'the role'}</strong>. If this is correct, please confirm so the placement process can be completed.</p>`,
      { label: 'Confirm my appointment', url: confirmUrl },
    ),
  ).catch(() => undefined);
  await notifySchoolAdmins(input.schoolId, {
    type: 'PLACEMENT_DECLARED',
    title: 'Placement recorded',
    body: `${application.name} was marked hired. Fee ${result.paid ? 'was deducted from your wallet' : 'invoice is due'}.`,
    link: '/school/placements',
  }).catch(() => undefined);

  return { ...result, confirmUrl };
}

export async function confirmPlacement(token: string) {
  if (!token) throw ApiError.badRequest('TOKEN_REQUIRED', 'Confirmation token is required');
  const hash = hashToken(token);
  const placement = await prisma.placement.findFirst({ where: { confirmationTokenHash: hash } });
  if (!placement) throw ApiError.notFound('PLACEMENT_NOT_FOUND', 'This confirmation link is invalid');
  if (placement.confirmationExpiresAt && placement.confirmationExpiresAt < new Date()) {
    throw ApiError.badRequest('TOKEN_EXPIRED', 'This confirmation link has expired');
  }
  if (placement.candidateConfirmedAt) {
    return { placement, alreadyConfirmed: true };
  }
  if (['WAIVED', 'CANCELLED', 'DISPUTED'].includes(placement.status)) {
    throw ApiError.badRequest('PLACEMENT_CLOSED', 'This placement is no longer open for confirmation');
  }
  const updated = await prisma.placement.update({
    where: { id: placement.id },
    data: {
      candidateConfirmedAt: new Date(),
      status: placement.status === 'PAID' ? 'PAID' : 'CONFIRMED',
    },
  });
  await notifySchoolAdmins(placement.schoolId, {
    type: 'PLACEMENT_CONFIRMED',
    title: 'Candidate confirmed hire',
    body: `${placement.candidateName} confirmed the appointment.`,
    link: '/school/placements',
  }).catch(() => undefined);
  return { placement: updated, alreadyConfirmed: false };
}

export async function reportUndeclaredHire(email: string, referenceCode: string) {
  const application = await prisma.application.findFirst({
    where: { email: email.toLowerCase(), referenceCode },
  });
  if (!application) throw ApiError.notFound('APPLICATION_NOT_FOUND', 'No application matches these details');
  const placement = await prisma.placement.findUnique({ where: { applicationId: application.id } });
  if (placement) return { reported: false, alreadyDeclared: true };
  const existingFlag = await prisma.riskFlag.findFirst({
    where: { applicationId: application.id, type: 'UNDECLARED_HIRE', status: { in: ['OPEN', 'REVIEWING'] } },
  });
  if (existingFlag) return { reported: false, alreadyDeclared: false, alreadyReported: true, flagId: existingFlag.id };

  const flag = await prisma.riskFlag.create({
    data: {
      type: 'UNDECLARED_HIRE',
      severity: 'HIGH',
      status: 'OPEN',
      entityType: 'APPLICATION',
      entityId: application.id,
      schoolId: application.schoolId,
      applicationId: application.id,
      title: 'Candidate reports an undeclared hire',
      details: {
        referenceCode: application.referenceCode,
        vacancyId: application.vacancyId,
        candidateEmail: application.email,
        candidatePhone: application.phone,
      },
    },
  });
  if (!['REJECTED', 'WITHDRAWN'].includes(application.status)) {
    await prisma.application.update({
      where: { id: application.id },
      data: { status: 'HIRED', hireDeclaredAt: new Date() },
    });
  }
  await notifyAdmins({
    type: 'RISK_FLAG',
    title: 'Undeclared hire reported',
    body: `Candidate ${application.name} reports being hired without a placement declaration.`,
    link: '/admin/placements',
  }).catch(() => undefined);
  return { reported: true, alreadyDeclared: false, flagId: flag.id };
}

export async function payPlacementInvoice(invoiceId: string, schoolId: string, userId: string) {
  const result = await prisma.$transaction(async (tx) => {
    const invoice = await tx.placementInvoice.findFirst({ where: { id: invoiceId, schoolId } });
    if (!invoice) throw ApiError.notFound('INVOICE_NOT_FOUND');
    if (invoice.status === 'PAID') return { invoice, alreadyPaid: true };
    if (invoice.status === 'CANCELLED') throw ApiError.badRequest('INVOICE_CANCELLED', 'This invoice was cancelled');
    const claimed = await tx.placementInvoice.updateMany({
      where: { id: invoice.id, schoolId, status: { in: ['ISSUED', 'PARTIALLY_PAID'] } },
      data: { status: 'PAID', paidAt: new Date(), method: 'WALLET', dueDate: null },
    });
    if (claimed.count === 0) {
      const current = await tx.placementInvoice.findUnique({ where: { id: invoice.id } });
      if (current?.status === 'PAID') return { invoice: current, alreadyPaid: true };
      throw ApiError.conflict('INVOICE_NOT_PAYABLE', 'This invoice cannot be paid');
    }
    await debitWallet(tx, schoolId, invoice.totalPaise, `Placement invoice ${invoice.invoiceNo}`, userId, `invoice:${invoice.id}`);
    await tx.placement.update({ where: { id: invoice.placementId }, data: { status: 'PAID' } });
    const updated = await tx.placementInvoice.findUnique({ where: { id: invoice.id } });
    return { invoice: updated!, alreadyPaid: false };
  });
  return result;
}
