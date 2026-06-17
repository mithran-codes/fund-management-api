import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { validate } from '../middleware/validate';
import { cacheResponse, invalidateCache } from '../middleware/cache';
import { FundRepository } from '../repositories/FundRepository';
import { FundService } from '../services/FundService';
import { FundController } from '../controllers/FundController';

const router = Router();

// Dependency wiring
const repository = new FundRepository(prisma);
const service = new FundService(repository);
const controller = new FundController(service);

// Validation schemas
const fundStatusValues = ['Fundraising', 'Investing', 'Closed'] as const;
const currentYear = new Date().getFullYear();

const createFundSchema = z
  .object({
    name: z.string().min(1, 'Name is required').max(255, 'Name must be at most 255 characters'),
    vintage_year: z
      .number()
      .int('Vintage year must be an integer')
      .min(1900, 'Vintage year must be 1900 or later')
      .max(currentYear + 10, `Vintage year must be at most ${currentYear + 10}`),
    target_size_usd: z
      .number()
      .positive('Target size must be positive')
      .max(999_999_999_999.99, 'Target size exceeds maximum allowed value'),
    status: z.enum(fundStatusValues),
  })
  .strict();

const updateFundSchema = z
  .object({
    id: z.string().uuid('Invalid fund ID format'),
    name: z.string().min(1, 'Name is required').max(255, 'Name must be at most 255 characters'),
    vintage_year: z
      .number()
      .int('Vintage year must be an integer')
      .min(1900, 'Vintage year must be 1900 or later')
      .max(currentYear + 10, `Vintage year must be at most ${currentYear + 10}`),
    target_size_usd: z
      .number()
      .positive('Target size must be positive')
      .max(999_999_999_999.99, 'Target size exceeds maximum allowed value'),
    status: z.enum(fundStatusValues),
  })
  .strict();

/**
 * @openapi
 * /funds:
 *   get:
 *     tags: [Funds]
 *     summary: List all funds
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           maximum: 100
 *         description: Items per page
 *     responses:
 *       200:
 *         description: Paginated array of funds
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Fund'
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     page:
 *                       type: integer
 *                     limit:
 *                       type: integer
 *                     total:
 *                       type: integer
 *                     total_pages:
 *                       type: integer
 */
router.get(
  '/',
  cacheResponse(
    (req) => `funds:list:p${req.query.page || 1}:l${req.query.limit || 20}`,
    300,
  ),
  (req, res, next) => {
    controller.list(req, res, next).catch(next);
  },
);

/**
 * @openapi
 * /funds:
 *   post:
 *     tags: [Funds]
 *     summary: Create a new fund
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateFund'
 *     responses:
 *       201:
 *         description: Fund created
 *         headers:
 *           Location:
 *             schema:
 *               type: string
 *             description: URL of the created fund
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Fund'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/', validate(createFundSchema), async (req, res, next) => {
  try {
    await controller.create(req, res, next);
    await invalidateCache('funds:list:*');
  } catch (err) {
    next(err);
  }
});

/**
 * @openapi
 * /funds:
 *   put:
 *     tags: [Funds]
 *     summary: Update an existing fund
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateFund'
 *     responses:
 *       200:
 *         description: Fund updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Fund'
 *       404:
 *         description: Fund not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.put('/', validate(updateFundSchema), async (req, res, next) => {
  try {
    await controller.update(req, res, next);
    await invalidateCache(`funds:${req.body.id}`, 'funds:list:*');
  } catch (err) {
    next(err);
  }
});

/**
 * @openapi
 * /funds/{id}:
 *   get:
 *     tags: [Funds]
 *     summary: Get a specific fund
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Fund details
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Fund'
 *       404:
 *         description: Fund not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get(
  '/:id',
  cacheResponse((req) => `funds:${req.params.id}`, 600),
  (req, res, next) => {
    controller.getById(req, res, next).catch(next);
  },
);

export default router;
