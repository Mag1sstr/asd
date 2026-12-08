import { Router } from 'express';
import { createOrder, listAdminOrders, listOrders, updateOrderStatus } from '../controllers/orderController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/asyncRoute.js';

export const orderRoutes = Router();
orderRoutes.use(requireAuth);
orderRoutes.get('/admin', requireAdmin, asyncRoute(listAdminOrders));
orderRoutes.patch('/:id/status', requireAdmin, asyncRoute(updateOrderStatus));
orderRoutes.get('/', asyncRoute(listOrders));
orderRoutes.post('/', asyncRoute(createOrder));
