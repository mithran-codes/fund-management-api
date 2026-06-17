import type { Request, Response, NextFunction } from 'express';
import type { InvestorService } from '../services/InvestorService';
import { parsePagination, paginatedResponse } from '../lib/pagination';
import logger from '../lib/logger';

export class InvestorController {
  constructor(private readonly service: InvestorService) {}

  async list(req: Request, res: Response, _next: NextFunction): Promise<void> {
    logger.info({ requestId: req.id }, 'Listing all investors');
    const pagination = parsePagination(req);
    const { data, total } = await this.service.findAll(pagination.skip, pagination.take);
    res.json(paginatedResponse(data, total, pagination));
  }

  async create(req: Request, res: Response, _next: NextFunction): Promise<void> {
    logger.info({ requestId: req.id, body: req.body }, 'Creating investor');
    const investor = await this.service.create(req.body);
    res.setHeader('Location', `/v1/investors/${investor.id}`);
    res.status(201).json(investor);
  }
}
