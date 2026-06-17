import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { validate } from '../middleware/validate';
import { cacheResponse, invalidateCache } from '../middleware/cache';
import { InvestorRepository } from '../repositories/InvestorRepository';
import { InvestorService } from '../services/InvestorService';
import { InvestorController } from '../controllers/InvestorController';

const router = Router();

// Dependency wiring
const repository = new InvestorRepository(prisma);
const service = new InvestorService(repository);
const controller = new InvestorController(service);

// Validation schemas
const investorTypeValues = ['Individual', 'Institution', 'Family Office'] as const;

const createInvestorSchema = z
  .object({
    name: z.string().min(1, 'Name is required').max(255, 'Name must be at most 255 characters'),
    investor_type: z.enum(investorTypeValues),
    email: z
      .string()
      .email('Invalid email format')
      .max(255, 'Email must be at most 255 characters'),
  })
  .strict();

/**
 * @openapi
 * /investors:
 *   get:
 *     tags: [Investors]
 *     summary: List all investors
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
 *         description: Paginated array of investors
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Investor'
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
    (req) => `investors:list:p${req.query.page || 1}:l${req.query.limit || 20}`,
    300,
  ),
  (req, res, next) => {
    controller.list(req, res, next).catch(next);
  },
);

/**
 * @openapi
 * /investors:
 *   post:
 *     tags: [Investors]
 *     summary: Create a new investor
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateInvestor'
 *     responses:
 *       201:
 *         description: Investor created
 *         headers:
 *           Location:
 *             schema:
 *               type: string
 *             description: URL of the created investor
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Investor'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       409:
 *         description: Duplicate email
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/', validate(createInvestorSchema), async (req, res, next) => {
  try {
    await controller.create(req, res, next);
    await invalidateCache('investors:list:*');
  } catch (err) {
    next(err);
  }
});

export default router;
