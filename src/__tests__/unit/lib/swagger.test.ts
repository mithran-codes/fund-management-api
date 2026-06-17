export {};

const mockSwaggerSpec = {
  openapi: '3.0.0',
  info: { title: 'Private Markets API', version: '1.0.0' },
  paths: {},
};

let capturedOptions: Record<string, unknown> | undefined;

jest.mock('swagger-jsdoc', () => {
  const mockFn = jest.fn().mockImplementation((opts: Record<string, unknown>) => {
    capturedOptions = opts;
    return mockSwaggerSpec;
  });
  return { __esModule: true, default: mockFn };
});

describe('swagger', () => {
  it('should export a swagger spec object', () => {
    const swaggerSpec = require('../../../lib/swagger').default;

    expect(swaggerSpec).toBeDefined();
    expect(swaggerSpec).toBe(mockSwaggerSpec);
  });

  it('should call swaggerJsdoc with options containing openapi 3.0.0', () => {
    require('../../../lib/swagger');

    expect(capturedOptions).toBeDefined();
    const definition = (capturedOptions as Record<string, any>).definition;
    expect(definition.openapi).toBe('3.0.0');
    expect(definition.info.title).toBe('Private Markets API');
    expect(definition.info.version).toBe('1.0.0');
  });

  it('should include API path pattern in options', () => {
    require('../../../lib/swagger');

    expect((capturedOptions as Record<string, any>).apis).toEqual(['./src/routes/*.ts']);
  });

  it('should include component schemas in the definition', () => {
    require('../../../lib/swagger');

    const schemas = (capturedOptions as Record<string, any>).definition.components.schemas;
    expect(schemas).toHaveProperty('Fund');
    expect(schemas).toHaveProperty('Investor');
    expect(schemas).toHaveProperty('Investment');
    expect(schemas).toHaveProperty('ErrorResponse');
  });
});
