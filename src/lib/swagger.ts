import swaggerJsdoc from 'swagger-jsdoc';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Private Markets API',
      version: '1.0.0',
      description:
        'RESTful API for managing private market funds, investors, and their investments',
    },
    servers: [
      {
        url: 'http://localhost:3000/v1',
        description: 'Local development',
      },
    ],
    components: {
      schemas: {
        Fund: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid', description: 'Unique identifier' },
            name: { type: 'string', description: 'Fund name' },
            vintage_year: { type: 'integer', description: 'Year established' },
            target_size_usd: { type: 'number', description: 'Target size in USD' },
            status: {
              type: 'string',
              enum: ['Fundraising', 'Investing', 'Closed'],
              description: 'Fund status',
            },
            created_at: { type: 'string', format: 'date-time', description: 'Creation timestamp' },
          },
        },
        CreateFund: {
          type: 'object',
          required: ['name', 'vintage_year', 'target_size_usd', 'status'],
          properties: {
            name: { type: 'string', minLength: 1 },
            vintage_year: { type: 'integer' },
            target_size_usd: { type: 'number', minimum: 0, exclusiveMinimum: true },
            status: { type: 'string', enum: ['Fundraising', 'Investing', 'Closed'] },
          },
        },
        UpdateFund: {
          type: 'object',
          required: ['id', 'name', 'vintage_year', 'target_size_usd', 'status'],
          properties: {
            id: { type: 'string', format: 'uuid' },
            name: { type: 'string', minLength: 1 },
            vintage_year: { type: 'integer' },
            target_size_usd: { type: 'number', minimum: 0, exclusiveMinimum: true },
            status: { type: 'string', enum: ['Fundraising', 'Investing', 'Closed'] },
          },
        },
        Investor: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid', description: 'Unique identifier' },
            name: { type: 'string', description: 'Investor name' },
            investor_type: {
              type: 'string',
              enum: ['Individual', 'Institution', 'Family Office'],
              description: 'Type of investor',
            },
            email: { type: 'string', format: 'email', description: 'Contact email' },
            created_at: { type: 'string', format: 'date-time', description: 'Creation timestamp' },
          },
        },
        CreateInvestor: {
          type: 'object',
          required: ['name', 'investor_type', 'email'],
          properties: {
            name: { type: 'string', minLength: 1 },
            investor_type: { type: 'string', enum: ['Individual', 'Institution', 'Family Office'] },
            email: { type: 'string', format: 'email' },
          },
        },
        Investment: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid', description: 'Unique identifier' },
            investor_id: { type: 'string', format: 'uuid', description: 'Investor reference' },
            fund_id: { type: 'string', format: 'uuid', description: 'Fund reference' },
            amount_usd: { type: 'number', description: 'Investment amount in USD' },
            investment_date: {
              type: 'string',
              format: 'date',
              description: 'Date of investment (YYYY-MM-DD)',
            },
          },
        },
        CreateInvestment: {
          type: 'object',
          required: ['investor_id', 'amount_usd', 'investment_date'],
          properties: {
            investor_id: { type: 'string', format: 'uuid' },
            amount_usd: { type: 'number', minimum: 0, exclusiveMinimum: true },
            investment_date: { type: 'string', format: 'date', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
          },
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            error: {
              type: 'object',
              properties: {
                code: { type: 'string' },
                message: { type: 'string' },
                details: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      field: { type: 'string' },
                      message: { type: 'string' },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
  apis: ['./src/routes/*.ts'],
};

const swaggerSpec = swaggerJsdoc(options);

export default swaggerSpec;
