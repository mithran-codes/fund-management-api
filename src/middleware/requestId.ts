import type { RequestHandler } from 'express';
import { v4 as uuidv4 } from 'uuid';

export const requestId: RequestHandler = (req, res, next) => {
  const id = (req.headers['x-request-id'] as string | undefined) ?? uuidv4();
  req.id = id;
  res.setHeader('X-Request-ID', id);
  next();
};
