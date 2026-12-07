import { Router } from 'express';
import directory from './directory.routes';
import dashboard from './dashboard.routes';
import control from './control.routes';
import commerce from './commerce.routes';
import vacancies from './vacancies.routes';
import placements from './placements.routes';

const router = Router();
router.use('/', directory);
router.use('/', dashboard);
router.use('/', control);
router.use('/', commerce);
router.use('/', vacancies);
router.use('/', placements);

export default router;
