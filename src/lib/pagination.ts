import type { Request } from 'express';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

interface PaginationParams {
  skip: number;
  take: number;
  page: number;
  limit: number;
}

interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
}

export function parsePagination(req: Request): PaginationParams {
  const rawPage = req.query.page;
  const rawLimit = req.query.limit;

  const page = Math.max(
    1,
    parseInt(typeof rawPage === 'string' ? rawPage : '', 10) || DEFAULT_PAGE,
  );
  const limit = Math.min(
    MAX_LIMIT,
    Math.max(1, parseInt(typeof rawLimit === 'string' ? rawLimit : '', 10) || DEFAULT_LIMIT),
  );

  return {
    skip: (page - 1) * limit,
    take: limit,
    page,
    limit,
  };
}

export function paginatedResponse<T>(
  data: T[],
  total: number,
  params: PaginationParams,
): PaginatedResponse<T> {
  return {
    data,
    pagination: {
      page: params.page,
      limit: params.limit,
      total,
      total_pages: Math.ceil(total / params.limit),
    },
  };
}
