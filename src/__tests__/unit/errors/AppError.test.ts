import { AppError } from '../../../errors/AppError';

describe('AppError', () => {
  describe('constructor', () => {
    it('should set statusCode, code, and message', () => {
      const error = new AppError(500, 'INTERNAL', 'Something went wrong');

      expect(error.statusCode).toBe(500);
      expect(error.code).toBe('INTERNAL');
      expect(error.message).toBe('Something went wrong');
    });

    it('should be an instance of Error', () => {
      const error = new AppError(400, 'BAD_REQUEST', 'Bad request');

      expect(error).toBeInstanceOf(Error);
    });

    it('should be an instance of AppError', () => {
      const error = new AppError(400, 'BAD_REQUEST', 'Bad request');

      expect(error).toBeInstanceOf(AppError);
    });

    it('should have the correct prototype chain after Object.setPrototypeOf', () => {
      const error = new AppError(422, 'UNPROCESSABLE', 'Invalid');

      expect(Object.getPrototypeOf(error)).toBe(AppError.prototype);
    });

    it('should have a stack trace', () => {
      const error = new AppError(500, 'ERR', 'msg');

      expect(error.stack).toBeDefined();
    });
  });

  describe('static notFound', () => {
    it('should create a 404 error with RESOURCE_NOT_FOUND code', () => {
      const error = AppError.notFound('Fund not found');

      expect(error).toBeInstanceOf(AppError);
      expect(error.statusCode).toBe(404);
      expect(error.code).toBe('RESOURCE_NOT_FOUND');
      expect(error.message).toBe('Fund not found');
    });
  });

  describe('static conflict', () => {
    it('should create a 409 error with CONFLICT code', () => {
      const error = AppError.conflict('Duplicate entry');

      expect(error).toBeInstanceOf(AppError);
      expect(error.statusCode).toBe(409);
      expect(error.code).toBe('CONFLICT');
      expect(error.message).toBe('Duplicate entry');
    });
  });

  describe('static validation', () => {
    it('should create a 400 error with VALIDATION_ERROR code', () => {
      const error = AppError.validation('Invalid input');

      expect(error).toBeInstanceOf(AppError);
      expect(error.statusCode).toBe(400);
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.message).toBe('Invalid input');
    });
  });
});
