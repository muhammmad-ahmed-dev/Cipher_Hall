import { validateEnv } from './env.validation.js';

const validEnv = {
  DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/cipherhall',
  JWT_SECRET: 'a-long-enough-secret-of-at-least-32-chars',
};

describe('validateEnv', () => {
  it('accepts a valid postgres URL and a 32+ character JWT secret', () => {
    expect(validateEnv({ ...validEnv })).toEqual(validEnv);
  });

  it('accepts the short postgres:// scheme too', () => {
    const env = { ...validEnv, DATABASE_URL: 'postgres://user:pass@db.example.com:5432/app' };
    expect(validateEnv(env)).toEqual(env);
  });

  it('rejects a missing or non-postgres DATABASE_URL', () => {
    expect(() => validateEnv({ ...validEnv, DATABASE_URL: undefined })).toThrow(/DATABASE_URL/);
    expect(() => validateEnv({ ...validEnv, DATABASE_URL: 'mysql://localhost/app' })).toThrow(
      /DATABASE_URL must be a postgresql:\/\/ connection string/,
    );
  });

  it('rejects a missing or short JWT_SECRET', () => {
    expect(() => validateEnv({ ...validEnv, JWT_SECRET: undefined })).toThrow(/JWT_SECRET/);
    expect(() => validateEnv({ ...validEnv, JWT_SECRET: 'too-short' })).toThrow(
      /JWT_SECRET must be at least 32 characters/,
    );
  });

  it('reports every invalid variable in one error', () => {
    expect(() => validateEnv({ DATABASE_URL: 'nope', JWT_SECRET: 'short' })).toThrow(
      /Invalid environment configuration:[\s\S]*DATABASE_URL[\s\S]*JWT_SECRET/,
    );
  });
});
