import { Router } from 'express';
import { pushController } from '../controllers/pushController';
import { authenticateToken } from '../middleware/auth';
import { pushLimiter } from '../middleware/rateLimit';

const router = Router();

// All API routes require a valid Supabase access token.
router.use(authenticateToken);

// Web Push Notifications (requires VAPID private key on server)
router.post('/push/subscribe', pushLimiter, pushController.subscribe);
router.post('/push/test', pushLimiter, pushController.testNotification);
router.post('/push/notify', pushLimiter, pushController.sendNotification);

export default router;
