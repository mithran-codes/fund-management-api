import type { Request } from 'express';
import { parsePagination, paginatedResponse } from '../../../lib/pagination';

function mockRequest(query: Record<string, unknown> = {}): Request {
  return { query } as unknown as Request;
}

describe('parsePagination', () => {
  describe('defaults', () => {
    it('should return default page=1 and limit=20 when no query params', () => {
      const result = parsePagination(mockRequest());

      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(result.skip).toBe(0);
      expect(result.take).toBe(20);
    });
  });

  describe('valid params', () => {
    it('should parse page and limit from string query params', () => {
      const result = parsePagination(mockRequest({ page: '3', limit: '10' }));

      expect(result.page).toBe(3);
      expect(result.limit).toBe(10);
      expect(result.skip).toBe(20);
      expect(result.take).toBe(10);
    });

    it('should calculate skip correctly for page 5 limit 25', () => {
      const result = parsePagination(mockRequest({ page: '5', limit: '25' }));

      expect(result.skip).toBe(100);
    });
  });

  describe('clamping', () => {
    it('should clamp page to minimum of 1 when page is "0"', () => {
      // parseInt("0") is 0 which is falsy, so || DEFAULT_PAGE gives 1
      // Then Math.max(1, 1) = 1
      const result = parsePagination(mockRequest({ page: '0' }));

      expect(result.page).toBe(1);
    });

    it('should clamp page to minimum of 1 when page is negative', () => {
      const result = parsePagination(mockRequest({ page: '-5' }));

      expect(result.page).toBe(1);
    });

    it('should clamp limit to maximum of 100 when limit > 100', () => {
      const result = parsePagination(mockRequest({ limit: '200' }));

      expect(result.limit).toBe(100);
    });

    it('should use default limit (20) when limit is "0" because parseInt("0") is falsy', () => {
      // parseInt("0") = 0, which is falsy, so || DEFAULT_LIMIT gives 20
      const result = parsePagination(mockRequest({ limit: '0' }));

      expect(result.limit).toBe(20);
    });

    it('should clamp limit to minimum of 1 when limit is negative', () => {
      // parseInt("-10") = -10, which is truthy, so || doesn't kick in
      // Math.max(1, -10) = 1
      const result = parsePagination(mockRequest({ limit: '-10' }));

      expect(result.limit).toBe(1);
    });

    it('should allow limit of exactly 100', () => {
      const result = parsePagination(mockRequest({ limit: '100' }));

      expect(result.limit).toBe(100);
    });

    it('should allow limit of exactly 1', () => {
      const result = parsePagination(mockRequest({ limit: '1' }));

      expect(result.limit).toBe(1);
    });
  });

  describe('NaN handling', () => {
    it('should use default page when page is NaN', () => {
      const result = parsePagination(mockRequest({ page: 'abc' }));

      expect(result.page).toBe(1);
    });

    it('should use default limit when limit is NaN', () => {
      const result = parsePagination(mockRequest({ limit: 'xyz' }));

      expect(result.limit).toBe(20);
    });
  });

  describe('non-string query params', () => {
    it('should use defaults when page is a number (not string)', () => {
      // typeof 3 !== 'string', so empty string is used, parseInt('') is NaN
      const result = parsePagination(mockRequest({ page: 3 }));

      expect(result.page).toBe(1);
    });

    it('should use defaults when limit is an array', () => {
      const result = parsePagination(mockRequest({ limit: ['10', '20'] }));

      expect(result.limit).toBe(20);
    });

    it('should use defaults when params are undefined', () => {
      const result = parsePagination(mockRequest({ page: undefined, limit: undefined }));

      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });
  });

  describe('skip calculation', () => {
    it('should calculate skip as (page - 1) * limit', () => {
      const result = parsePagination(mockRequest({ page: '4', limit: '15' }));

      expect(result.skip).toBe(45);
      expect(result.take).toBe(15);
    });
  });
});

describe('paginatedResponse', () => {
  it('should return correct structure with data and pagination', () => {
    const data = [{ id: 1 }, { id: 2 }];
    const params = { skip: 0, take: 10, page: 1, limit: 10 };

    const result = paginatedResponse(data, 25, params);

    expect(result).toEqual({
      data,
      pagination: {
        page: 1,
        limit: 10,
        total: 25,
        total_pages: 3,
      },
    });
  });

  it('should calculate total_pages correctly with exact division', () => {
    const params = { skip: 0, take: 10, page: 1, limit: 10 };

    const result = paginatedResponse([], 30, params);

    expect(result.pagination.total_pages).toBe(3);
  });

  it('should round up total_pages when there is a remainder', () => {
    const params = { skip: 0, take: 10, page: 1, limit: 10 };

    const result = paginatedResponse([], 31, params);

    expect(result.pagination.total_pages).toBe(4);
  });

  it('should return total_pages=0 when total is 0', () => {
    const params = { skip: 0, take: 10, page: 1, limit: 10 };

    const result = paginatedResponse([], 0, params);

    expect(result.pagination.total_pages).toBe(0);
    expect(result.pagination.total).toBe(0);
    expect(result.data).toEqual([]);
  });

  it('should pass through the data array as-is', () => {
    const data = [{ name: 'Fund A' }, { name: 'Fund B' }];
    const params = { skip: 0, take: 20, page: 1, limit: 20 };

    const result = paginatedResponse(data, 2, params);

    expect(result.data).toBe(data); // same reference
  });
});
