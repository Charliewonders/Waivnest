import { vi } from 'vitest';
vi.mock('server-only', () => ({}));
process.env.DATABASE_URL ??= 'postgres://postgres@localhost:5433/waivnest_test';
// The tests clear every table, so they refuse a database that is not named as a test one.
if (!new URL(process.env.DATABASE_URL).pathname.includes('test')) throw new Error('npm test clears its database. Point DATABASE_URL at one with "test" in its name.');
process.env.APP_SECRET = 'test-secret-that-is-long-enough-for-the-check';
process.env.SITE_URL = 'http://localhost:3000';
