import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import type { InvestmentService } from '../services/InvestmentService';
import { parsePagination, paginatedResponse } from '../lib/pagination';
import logger from '../lib/logger';

function getFundId(params: Record<string, unknown>): string | undefined {
  const value = params.fund_id;
  return typeof value === 'string' ? value : undefined;
}

export class InvestmentController {
  constructor(private readonly service: InvestmentService) {}

  async list(req: Request, res: Response, _next: NextFunction): Promise<void> {
    const fundId = getFundId(req.params);

    const uuidResult = z.string().uuid().safeParse(fundId);
    if (!uuidResult.success) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid fund ID format',
        },
      });
      return;
    }

    const validFundId = uuidResult.data;
    logger.info({ requestId: req.id, fundId: validFundId }, 'Listing investments for fund');

    const pagination = parsePagination(req);
    const { data, total } = await this.service.findByFund(
      validFundId,
      pagination.skip,
      pagination.take,
    );
    res.json(paginatedResponse(data, total, pagination));
  }

  async create(req: Request, res: Response, _next: NextFunction): Promise<void> {
    const fundId = getFundId(req.params);

    const uuidResult = z.string().uuid().safeParse(fundId);
    if (!uuidResult.success) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid fund ID format',
        },
      });
      return;
    }

    const validFundId = uuidResult.data;
    logger.info({ requestId: req.id, fundId: validFundId, body: req.body }, 'Creating investment');

    const investment = await this.service.create(validFundId, req.body);
    res.setHeader('Location', `/v1/funds/${validFundId}/investments`);
    res.status(201).json(investment);
  }
}
