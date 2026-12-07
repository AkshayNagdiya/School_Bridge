import { prisma } from '../config/db';
import { emitToUser } from '../config/realtime';
import { sendEmail } from './email';

export interface NotifyInput {
  userId: string;
  type: string;
  title: string;
  body?: string;
  link?: string;
  email?: string;
}

export async function notifyUser(input: NotifyInput): Promise<void> {
  const notification = await prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      link: input.link,
    },
  });
  emitToUser(input.userId, 'notification', notification);
  if (input.email) {
    await sendEmail(input.email, input.title, `<p>${input.body ?? input.title}</p>`);
  }
}

export async function notifySchoolAdmins(
  schoolId: string,
  input: Omit<NotifyInput, 'userId' | 'email'>,
): Promise<void> {
  const users = await prisma.user.findMany({
    where: { schoolId, role: 'SCHOOL_ADMIN', isActive: true },
    select: { id: true, email: true },
  });
  await Promise.all(
    users.map((u) =>
      notifyUser({ ...input, userId: u.id, email: u.email }).catch(() => undefined),
    ),
  );
}

export async function notifyVendorAdmins(
  vendorId: string,
  input: Omit<NotifyInput, 'userId' | 'email'>,
): Promise<void> {
  const users = await prisma.user.findMany({
    where: { vendorId, role: { in: ['VENDOR_OWNER', 'VENDOR_STAFF'] }, isActive: true },
    select: { id: true, email: true },
  });
  await Promise.all(
    users.map((u) =>
      notifyUser({ ...input, userId: u.id, email: u.email }).catch(() => undefined),
    ),
  );
}

export async function notifyAdmins(input: Omit<NotifyInput, 'userId' | 'email'>): Promise<void> {
  const users = await prisma.user.findMany({
    where: { role: { in: ['ADMIN', 'SUPER_ADMIN'] }, isActive: true },
    select: { id: true, email: true },
  });
  await Promise.all(
    users.map((u) =>
      notifyUser({ ...input, userId: u.id, email: u.email }).catch(() => undefined),
    ),
  );
}
