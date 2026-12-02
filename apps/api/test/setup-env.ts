process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/apoioforte_test?schema=public';
process.env.JWT_ACCESS_SECRET = 'test-secret-'.padEnd(64, 'x');
process.env.APP_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');
process.env.LOG_LEVEL = 'silent';
process.env.RATE_LIMIT_AUTH_PER_MINUTE = '1000';
process.env.LOGIN_MAX_ATTEMPTS = '5';
