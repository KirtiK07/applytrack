import { Router } from 'express';
import {
  listApplications,
  getStats,
  createApplication,
  getApplication,
  updateApplication,
  deleteApplication,
} from '../controllers/applicationController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createApplicationSchema,
  updateApplicationSchema,
  listQuerySchema,
} from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate(listQuerySchema, 'query'), listApplications);
router.get('/stats', getStats); // must come before '/:id'
router.post('/', validate(createApplicationSchema), createApplication);
router.get('/:id', getApplication);
router.patch('/:id', validate(updateApplicationSchema), updateApplication);
router.delete('/:id', deleteApplication);

export default router;
