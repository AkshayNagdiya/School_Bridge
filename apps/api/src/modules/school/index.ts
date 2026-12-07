import { Router } from 'express';
import { prisma } from '../../config/db';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { asyncHandler } from '../../utils/asyncHandler';
import { ApiError } from '../../utils/ApiError';
import { writeAudit } from '../../utils/audit';
import procurement from './procurement.routes';
import vacancies from './vacancies.routes';
import placements from './placements.routes';

const router = Router();

router.get(
  '/profile',
  authenticate,
  authorize('SCHOOL_ADMIN'),
  asyncHandler(async (req, res) => {
    if (!req.user?.schoolId) throw ApiError.forbidden('NO_SCHOOL');
    const school = await prisma.school.findUnique({ where: { id: req.user.schoolId } });
    if (!school) throw ApiError.notFound('SCHOOL_NOT_FOUND');
    res.json({ success: true, data: school });
  }),
);

router.patch(
  '/profile',
  authenticate,
  authorize('SCHOOL_ADMIN'),
  asyncHandler(async (req, res) => {
    if (!req.user?.schoolId) throw ApiError.forbidden('NO_SCHOOL');
    const before = await prisma.school.findUnique({ where: { id: req.user.schoolId } });
    if (!before) throw ApiError.notFound('SCHOOL_NOT_FOUND');
    const allowed = ['name', 'phone', 'board', 'contactPerson', 'studentStrength', 'address', 'logoUrl'];
    const data: Record<string, unknown> = {};
    for (const key of allowed) if (key in req.body) data[key] = req.body[key];
    const school = await prisma.school.update({ where: { id: before.id }, data });
    await writeAudit({ req, action: 'UPDATE_PROFILE', entity: 'School', entityId: school.id, before, after: school });
    res.json({ success: true, data: school });
  }),
);

router.use('/', procurement);
router.use('/', vacancies);
router.use('/', placements);

export default router;
