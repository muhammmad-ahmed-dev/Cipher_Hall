import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../enums.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';

function setup({ isPublic = false, header = 'Bearer good', verify = true, rows = [{ is_active: true, role: Role.STUDENT, full_name: 'Demo' }] } = {}) {
  const req: { headers: Record<string, string>; user?: { role: Role } } = { headers: header ? { authorization: header } : {} };
  const reflector = { getAllAndOverride: () => isPublic } as unknown as Reflector;
  const jwt = { verifyAsync: vi.fn(() => (verify ? Promise.resolve({ sub: 'u1', email: 'a@b.c', role: Role.ADMIN }) : Promise.reject(new Error('bad')))) };
  const db = { query: vi.fn(() => Promise.resolve(rows)) };
  const context = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
  return { req, run: () => new JwtAuthGuard(reflector, jwt as never, db as never).canActivate(context) };
}

describe('JwtAuthGuard', () => {
  it('rejects a protected route without a token', async () => {
    await expect(setup({ header: '' }).run()).rejects.toThrow(UnauthorizedException);
  });

  it('lets a public route through without a token', async () => {
    await expect(setup({ header: '', isPublic: true }).run()).resolves.toBe(true);
  });

  it('rejects an invalid or expired token', async () => {
    await expect(setup({ verify: false }).run()).rejects.toThrow('Invalid or expired token');
  });

  it('rejects a disabled account even with a valid token', async () => {
    const disabled = [{ is_active: false, role: Role.STUDENT, full_name: 'Demo' }];
    await expect(setup({ rows: disabled }).run()).rejects.toThrow(UnauthorizedException);
  });

  it('takes the role from the database, not from the token', async () => {
    const { req, run } = setup();
    await run();
    expect(req.user?.role).toBe(Role.STUDENT);
  });
});
