import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import type { FundService } from '../services/FundService';
import { parsePagination, paginatedResponse } from '../lib/pagination';
import logger from '../lib/logger';

export class FundController {
  constructor(private readonly service: FundService) {}

  async list(req: Request, res: Response, _next: NextFunction): Promise<void> {
    logger.info({ requestId: req.id }, 'Listing all funds');
    const pagination = parsePagination(req);
    const { data, total } = await this.service.findAll(pagination.skip, pagination.take);
    res.json(paginatedResponse(data, total, pagination));
  }

  async getById(req: Request, res: Response, _next: NextFunction): Promise<void> {
    const { id } = req.params;

    const uuidResult = z.string().uuid().safeParse(id);
    if (!uuidResult.success) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid fund ID format',
        },
      });
      return;
    }

    logger.info({ requestId: req.id, fundId: id }, 'Getting fund');
    const fund = await this.service.findById(id as string);
    res.json(fund);
  }

  async create(req: Request, res: Response, _next: NextFunction): Promise<void> {
    logger.info({ requestId: req.id, body: req.body }, 'Creating fund');
    const fund = await this.service.create(req.body);
    res.setHeader('Location', `/v1/funds/${fund.id}`);
    res.status(201).json(fund);
  }

  async update(req: Request, res: Response, _next: NextFunction): Promise<void> {
    const { id, ...data } = req.body;
    logger.info({ requestId: req.id, fundId: id }, 'Updating fund');
    const fund = await this.service.update(id as string, data);
    res.json(fund);
  }
}
