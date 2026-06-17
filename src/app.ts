import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { requestId } from './middleware/requestId';
import { requireJson } from './middleware/contentType';
import { errorHandler } from './middleware/errorHandler';
import fundsRouter from './routes/funds';
import investorsRouter from './routes/investors';
import investmentsRouter from './routes/investments';
import prisma from './lib/prisma';
import logger from './lib/logger';
import swaggerSpec from './lib/swagger';

const app = express();

// Security middleware
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
  : ['http://localhost:3000'];

app.use(helmet());
app.use(cors({ origin: allowedOrigins }));
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests, please try again later',
      },
    },
  }),
);
app.use(requestId);
app.use(requireJson);
app.use(express.json({ limit: '10kb' }));

// Swagger UI
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Health endpoints (outside /v1 — infrastructure concerns, not API resources)
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/ready', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    logger.error({ err }, 'Readiness check failed');
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
});

// API v1 routes
const v1 = express.Router();
v1.use('/funds', fundsRouter);
v1.use('/investors', investorsRouter);
v1.use('/funds/:fund_id/investments', investmentsRouter);

// 405 Method Not Allowed — for known paths with wrong methods
v1.all('/funds', (_req, res) => {
  res
    .set('Allow', 'GET, POST, PUT')
    .status(405)
    .json({
      error: {
        code: 'METHOD_NOT_ALLOWED',
        message: 'Allowed methods: GET, POST, PUT',
      },
    });
});

v1.all('/funds/:id', (_req, res) => {
  res
    .set('Allow', 'GET')
    .status(405)
    .json({
      error: {
        code: 'METHOD_NOT_ALLOWED',
        message: 'Allowed methods: GET',
      },
    });
});

v1.all('/investors', (_req, res) => {
  res
    .set('Allow', 'GET, POST')
    .status(405)
    .json({
      error: {
        code: 'METHOD_NOT_ALLOWED',
        message: 'Allowed methods: GET, POST',
      },
    });
});

v1.all('/funds/:fund_id/investments', (_req, res) => {
  res
    .set('Allow', 'GET, POST')
    .status(405)
    .json({
      error: {
        code: 'METHOD_NOT_ALLOWED',
        message: 'Allowed methods: GET, POST',
      },
    });
});

app.use('/v1', v1);

// 404 handler — unknown routes
app.use((_req, res) => {
  res.status(404).json({
    error: {
      code: 'RESOURCE_NOT_FOUND',
      message: 'The requested endpoint does not exist',
    },
  });
});

// Global error handler
app.use(errorHandler);

export default app;
