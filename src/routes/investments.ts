import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { validate } from '../middleware/validate';
import { cacheResponse, invalidateCache } from '../middleware/cache';
import { FundRepository } from '../repositories/FundRepository';
import { InvestorRepository } from '../repositories/InvestorRepository';
import { InvestmentRepository } from '../repositories/InvestmentRepository';
import { InvestmentService } from '../services/InvestmentService';
import { InvestmentController } from '../controllers/InvestmentController';

const router = Router({ mergeParams: true });

// Dependency wiring
const fundRepository = new FundRepository(prisma);
const investorRepository = new InvestorRepository(prisma);
const investmentRepository = new InvestmentRepository(prisma);
const service = new InvestmentService(investmentRepository, fundRepository, investorRepository);
const controller = new InvestmentController(service);

// Validation schemas
const createInvestmentSchema = z
  .object({
    investor_id: z.string().uuid('Invalid investor ID format'),
    amount_usd: z
      .number()
      .positive('Amount must be positive')
      .max(999_999_999_999.99, 'Amount exceeds maximum allowed value'),
    investment_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Investment date must be in YYYY-MM-DD format')
      .refine(
        (dateStr) => {
          const date = new Date(dateStr);
          return !isNaN(date.getTime()) && dateStr === date.toISOString().split('T')[0];
        },
        { message: 'Investment date is not a valid calendar date' },
      )
      .refine(
        (dateStr) => {
          const date = new Date(dateStr);
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          return date <= today;
        },
        { message: 'Investment date cannot be in the future' },
      ),
  })
  .strict();

/**
 * @openapi
 * /funds/{fund_id}/investments:
 *   get:
 *     tags: [Investments]
 *     summary: List all investments for a fund
 *     parameters:
 *       - in: path
 *         name: fund_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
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
 *         description: Paginated array of investments
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Investment'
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
 *       404:
 *         description: Fund not found
 */
router.get(
  '/',
  cacheResponse(
    (req) =>
      `investments:fund:${req.params.fund_id}:p${req.query.page || 1}:l${req.query.limit || 20}`,
    300,
  ),
  (req, res, next) => {
    controller.list(req, res, next).catch(next);
  },
);

/**
 * @openapi
 * /funds/{fund_id}/investments:
 *   post:
 *     tags: [Investments]
 *     summary: Create a new investment for a fund
 *     parameters:
 *       - in: path
 *         name: fund_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateInvestment'
 *     responses:
 *       201:
 *         description: Investment created
 *         headers:
 *           Location:
 *             schema:
 *               type: string
 *             description: URL of the fund's investments
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Investment'
 *       400:
 *         description: Validation error
 *       404:
 *         description: Fund or investor not found
 */
router.post('/', validate(createInvestmentSchema), async (req, res, next) => {
  try {
    await controller.create(req, res, next);
    await invalidateCache(`investments:fund:${req.params.fund_id}:*`);
  } catch (err) {
    next(err);
  }
});

export default router;
