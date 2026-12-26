process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/stockpilot_test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'stockpilot-test-secret-key-at-least-32-chars-long';
process.env.FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
