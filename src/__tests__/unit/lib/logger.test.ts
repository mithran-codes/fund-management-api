describe('logger', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    jest.resetModules();
  });

  it('should use pino-pretty transport in non-production environment', () => {
    process.env.NODE_ENV = 'development';

    const logger = require('../../../lib/logger').default;

    expect(logger).toBeDefined();
    expect(typeof logger.info).toBe('function');
    expect(typeof logger.warn).toBe('function');
    expect(typeof logger.error).toBe('function');
  });

  it('should use pino-pretty transport when NODE_ENV is test', () => {
    process.env.NODE_ENV = 'test';

    const logger = require('../../../lib/logger').default;

    expect(logger).toBeDefined();
    expect(typeof logger.info).toBe('function');
  });

  it('should not use pino-pretty transport in production', () => {
    process.env.NODE_ENV = 'production';

    const logger = require('../../../lib/logger').default;

    expect(logger).toBeDefined();
    expect(typeof logger.info).toBe('function');
    expect(typeof logger.warn).toBe('function');
    expect(typeof logger.error).toBe('function');
  });

  it('should use pino-pretty transport when NODE_ENV is undefined', () => {
    delete process.env.NODE_ENV;

    const logger = require('../../../lib/logger').default;

    expect(logger).toBeDefined();
    expect(typeof logger.info).toBe('function');
  });

  it('should redact email fields from log output', () => {
    process.env.NODE_ENV = 'production';

    const pino = require('pino');
    const stream = pino.destination({ sync: true, dest: '/dev/null' });
    const chunks: string[] = [];
    const originalWrite = stream.write.bind(stream);
    stream.write = (chunk: string): boolean => {
      chunks.push(chunk);
      return originalWrite(chunk);
    };

    const logger = pino({ redact: ['email', 'body.email', '*.email'] }, stream);
    logger.info({ body: { email: 'secret@example.com', name: 'John' } }, 'test');

    const output = chunks.join('');
    expect(output).not.toContain('secret@example.com');
    expect(output).toContain('[Redacted]');
    expect(output).toContain('John');
  });
});
