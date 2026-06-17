import pino from 'pino';

const logger = pino({
  redact: ['email', 'body.email', '*.email'],
  transport:
    process.env.NODE_ENV !== 'production'
      ? { target: 'pino-pretty', options: { colorize: true } }
      : undefined,
});

export default logger;
