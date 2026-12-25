import { vi } from 'vitest';
vi.mock('server-only', () => ({}));
process.env.DATABASE_URL ??= 'postgres://postgres@localhost:5433/waivnest_test';
process.env.APP_SECRET = 'test-secret-that-is-long-enough-for-the-check';
process.env.SITE_URL = 'http://localhost:3000';
