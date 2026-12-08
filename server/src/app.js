import cors from 'cors';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { bootstrapStatus } from './controllers/adminController.js';
import { asyncRoute } from './middleware/asyncRoute.js';
import { openApi } from './docs/openApi.js';
import { healthRoutes } from './routes/healthRoutes.js';
import { authRoutes } from './routes/authRoutes.js';
import { productRoutes } from './routes/productRoutes.js';
import { categoryRoutes } from './routes/categoryRoutes.js';
import { newsRoutes } from './routes/newsRoutes.js';
import { commentRoutes } from './routes/commentRoutes.js';
import { cartRoutes } from './routes/cartRoutes.js';
import { orderRoutes } from './routes/orderRoutes.js';
import { uploadRoutes } from './routes/uploadRoutes.js';
import { inquiryRoutes } from './routes/inquiryRoutes.js';
import { uploadsDir } from './controllers/uploadController.js';

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(',') ?? true }));
app.use(express.json({ limit: '2mb' }));
app.use('/uploads', express.static(uploadsDir));
app.use('/api/health', healthRoutes);
app.use('/api', authRoutes);
app.use('/api', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/reviews', commentRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/inquiries', inquiryRoutes);
app.get('/api/admin/bootstrap-status', asyncRoute(bootstrapStatus));
app.get('/api/openapi.json', (_req, res) => res.json(openApi));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApi));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  console.error('Request failed:', {
    method: req.method,
    path: req.path,
    code: error.code,
    message: error.message,
  });
  const databaseUnavailable = (typeof error.code === 'string' && error.code.startsWith('08')) ||
    ['ECONNRESET', 'ECONNREFUSED', 'EHOSTUNREACH', 'ETIMEDOUT', 'ENOTFOUND', '57P01', '53300'].includes(error.code);
  const status = error.code === '23505' ? 409
    : ['23503', '23514', '22P02'].includes(error.code) ? 400
      : databaseUnavailable ? 503
        : Number.isInteger(error.status) && error.status < 500 ? error.status
          : 500;
  const message = error.code === '23505' ? 'Already exists'
    : error.code === '23503' ? 'Referenced record does not exist'
      : error.code === '23514' || error.code === '22P02' ? 'Invalid input'
        : databaseUnavailable ? 'Database temporarily unavailable'
          : status < 500 ? error.message || 'Request failed'
            : 'Internal server error';
  res.status(status).json({ error: message });
});

export { app };
