import dotenv from 'dotenv';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('Admin@12345', 12);

  const superAdmin = await prisma.user.upsert({
    where: { email: 'superadmin@platform.test' },
    update: {},
    create: {
      name: 'Platform Super Admin',
      email: 'superadmin@platform.test',
      passwordHash,
      role: 'SUPER_ADMIN',
      isActive: true,
      isEmailVerified: true,
    },
  });

  const admin = await prisma.user.upsert({
    where: { email: 'admin@platform.test' },
    update: {},
    create: {
      name: 'Platform Admin',
      email: 'admin@platform.test',
      passwordHash,
      role: 'ADMIN',
      isActive: true,
      isEmailVerified: true,
    },
  });

  let school = await prisma.school.findUnique({ where: { code: 'GVPS' } });
  if (!school) {
    school = await prisma.school.create({
      data: {
        name: 'Green Valley Public School',
        code: 'GVPS',
        email: 'school@platform.test',
        phone: '+91 98765 43210',
        board: 'CBSE',
        contactPerson: 'Meera Sharma',
        studentStrength: 1200,
        status: 'ACTIVE',
        address: { city: 'Jaipur', state: 'Rajasthan', line1: '12 Green Valley Road' },
        createdBy: superAdmin.id,
      },
    });
  }

  const schoolAdmin = await prisma.user.upsert({
    where: { email: 'school@platform.test' },
    update: { schoolId: school.id },
    create: {
      name: 'Meera Sharma',
      email: 'school@platform.test',
      passwordHash,
      role: 'SCHOOL_ADMIN',
      schoolId: school.id,
      isActive: true,
      isEmailVerified: true,
    },
  });

  let vendor = await prisma.vendor.findFirst({ where: { email: 'vendor@platform.test' } });
  if (!vendor) {
    vendor = await prisma.vendor.create({
      data: {
        businessName: 'Sunrise School Supplies',
        email: 'vendor@platform.test',
        phone: '+91 90000 11111',
        gstNumber: '08ABCDE1234F1Z5',
        panNumber: 'ABCDE1234F',
        contactPerson: 'Ravi Kumar',
        categories: ['Uniforms', 'ID cards and printing', 'Books and stationery'],
        serviceAreas: ['Jaipur', 'Rajasthan'],
        status: 'ACTIVE',
        kycVerified: true,
        address: { city: 'Jaipur', state: 'Rajasthan', line1: '45 Industrial Area' },
        createdBy: superAdmin.id,
      },
    });
  }

  const vendorOwner = await prisma.user.upsert({
    where: { email: 'vendor@platform.test' },
    update: { vendorId: vendor.id },
    create: {
      name: 'Ravi Kumar',
      email: 'vendor@platform.test',
      passwordHash,
      role: 'VENDOR_OWNER',
      vendorId: vendor.id,
      isActive: true,
      isEmailVerified: true,
    },
  });

  await prisma.schoolVendorLink.upsert({
    where: { schoolId_vendorId: { schoolId: school.id, vendorId: vendor.id } },
    create: { schoolId: school.id, vendorId: vendor.id, status: 'ACTIVE', approvedAt: new Date(), requestedBy: admin.id },
    update: { status: 'ACTIVE' },
  });

  const adminPermissions = [
    'view_dashboard',
    'manage_schools',
    'manage_vendors',
    'manage_links',
    'manage_commerce',
    'manage_vacancies',
    'manage_users',
    'manage_access',
    'manage_cms',
    'manage_settings',
    'view_audit',
    'view_reports',
    'manage_placements',
  ];
  await prisma.adminPermission.createMany({
    data: adminPermissions.map((permission) => ({ adminId: admin.id, permission, grantedBy: superAdmin.id })),
    skipDuplicates: true,
  });

  if ((await prisma.placementFeeRule.count()) === 0) {
    await prisma.placementFeeRule.create({
      data: {
        scope: 'GLOBAL',
        type: 'FIXED',
        flatPaise: 500000n,
        gstOnFee: true,
        status: 'ACTIVE',
        createdBy: superAdmin.id,
      },
    });
  }

  await prisma.schoolWallet.upsert({
    where: { schoolId: school.id },
    create: { schoolId: school.id, balancePaise: 5_000_000n },
    update: {},
  });

  if ((await prisma.agreementAcceptance.count({ where: { schoolId: school.id, type: 'SCHOOL_TOS' } })) === 0) {
    await prisma.agreementAcceptance.create({
      data: { userId: schoolAdmin.id, schoolId: school.id, type: 'SCHOOL_TOS', version: '2026-01' },
    });
  }
  if ((await prisma.agreementAcceptance.count({ where: { vendorId: vendor.id, type: 'VENDOR_TOS' } })) === 0) {
    await prisma.agreementAcceptance.create({
      data: { userId: vendorOwner.id, vendorId: vendor.id, type: 'VENDOR_TOS', version: '2026-01' },
    });
  }

  if ((await prisma.commissionRule.count()) === 0) {
    await prisma.commissionRule.createMany({
      data: [
        { scope: 'GLOBAL', type: 'PERCENTAGE', rateBps: 800, gstOnCommission: true, status: 'ACTIVE', createdBy: superAdmin.id },
        { scope: 'CATEGORY', category: 'Books and stationery', type: 'PERCENTAGE', rateBps: 500, gstOnCommission: true, status: 'ACTIVE', createdBy: superAdmin.id },
      ],
    });
  }

  if ((await prisma.catalogItem.count({ where: { vendorId: vendor.id } })) === 0) {
    await prisma.catalogItem.create({
      data: {
        vendorId: vendor.id,
        name: 'School Uniform Shirt',
        itemType: 'PRODUCT',
        category: 'Uniforms',
        subCategory: 'Shirts',
        description: 'Durable cotton shirt in school colours.',
        pricingUnit: 'piece',
        attributes: { fabric: 'Cotton blend', colors: ['White', 'Blue'] },
        sizes: {
          create: [
            { label: 'S', pricePaise: 45000, stock: 100 },
            { label: 'M', pricePaise: 48000, stock: 100 },
            { label: 'L', pricePaise: 52000, stock: 100 },
            { label: 'XL', pricePaise: 55000, stock: 50 },
          ],
        },
      },
    });
    await prisma.catalogItem.create({
      data: {
        vendorId: vendor.id,
        name: 'Student ID Card Printing',
        itemType: 'SERVICE',
        category: 'ID cards and printing',
        description: 'PVC ID cards with lanyards, printed from your CSV data.',
        pricingUnit: 'card',
        sizes: { create: [{ label: 'Standard', pricePaise: 3500, stock: 0 }] },
      },
    });
    await prisma.catalogItem.create({
      data: {
        vendorId: vendor.id,
        name: 'Coding Club Course (Grade 6-8)',
        itemType: 'COURSE',
        category: 'Courses and training',
        description: '12-week online coding course, one session per week.',
        pricingUnit: 'student',
        attributes: { durationWeeks: 12, mode: 'ONLINE', batchSize: 30 },
        sizes: { create: [{ label: 'Per student', pricePaise: 150000, stock: 0 }] },
      },
    });
  }

  if ((await prisma.vacancy.count({ where: { schoolId: school.id } })) === 0) {
    await prisma.vacancy.createMany({
      data: [
        {
          schoolId: school.id,
          title: 'Senior Mathematics Teacher',
          slug: 'senior-mathematics-teacher-gvps',
          department: 'Academics',
          subject: 'Mathematics',
          jobType: 'FULL_TIME',
          qualification: 'M.Sc + B.Ed',
          experienceMin: 3,
          experienceMax: 8,
          salaryMin: 45000,
          salaryMax: 65000,
          showSalary: true,
          openings: 1,
          city: 'Jaipur',
          state: 'Rajasthan',
          description: 'Teach Mathematics to senior secondary students and coordinate the maths club.',
          responsibilities: ['Plan and deliver lessons', 'Assess and mentor students', 'Coordinate maths club'],
          lastDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          status: 'PUBLISHED',
          publishedAt: new Date(),
          createdBy: schoolAdmin.id,
        },
        {
          schoolId: school.id,
          title: 'Sports Coach',
          slug: 'sports-coach-gvps',
          department: 'Sports',
          jobType: 'PART_TIME',
          qualification: 'B.P.Ed',
          experienceMin: 1,
          experienceMax: 5,
          salaryMin: 20000,
          salaryMax: 30000,
          showSalary: false,
          openings: 2,
          city: 'Jaipur',
          state: 'Rajasthan',
          description: 'Coach athletics and team sports for middle and senior school.',
          responsibilities: ['Conduct practice sessions', 'Organise tournaments'],
          lastDate: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000),
          status: 'PUBLISHED',
          publishedAt: new Date(),
          createdBy: schoolAdmin.id,
        },
      ],
    });
  }

  await prisma.systemSetting.upsert({
    where: { key: 'maintenance' },
    create: { key: 'maintenance', value: { enabled: false, message: null } },
    update: {},
  });
  await prisma.systemSetting.upsert({
    where: { key: 'vacancy_moderation' },
    create: { key: 'vacancy_moderation', value: { enabled: false } },
    update: {},
  });
  await prisma.systemSetting.upsert({
    where: { key: 'hiring_unlock_fee_paise' },
    create: { key: 'hiring_unlock_fee_paise', value: 9900 },
    update: {},
  });
  await prisma.systemSetting.upsert({
    where: { key: 'placement_fee_default' },
    create: { key: 'placement_fee_default', value: { flatPaise: 500000, gstOnFee: true, gstBps: 1800 } },
    update: {},
  });

  for (const key of ['hiring', 'procurement', 'messaging']) {
    const existingFlag = await prisma.featureFlag.findFirst({ where: { key, scope: 'GLOBAL' } });
    if (!existingFlag) {
      await prisma.featureFlag.create({ data: { key, scope: 'GLOBAL', enabled: true, updatedBy: superAdmin.id } });
    }
  }

  await prisma.cmsPage.upsert({
    where: { slug: 'home' },
    create: {
      slug: 'home',
      title: 'Home',
      content: {
        heroTitle: 'One platform for school supplies and hiring',
        heroSubtitle: 'Buy uniforms, ID cards, books and courses from verified vendors. Post vacancies and hire staff.',
      },
      status: 'PUBLISHED',
    },
    update: {},
  });

  console.log('Seed complete.');
  console.log('Logins (password: Admin@12345):');
  console.log('  Super Admin : superadmin@platform.test');
  console.log('  Admin       : admin@platform.test');
  console.log('  School      : school@platform.test');
  console.log('  Vendor      : vendor@platform.test');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
