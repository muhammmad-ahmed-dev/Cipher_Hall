import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role, type AuthUser } from '../enums.js';
import { RolesGuard } from './roles.guard.js';

function contextFor(user: Partial<AuthUser> | undefined): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);
  const requireRoles = (roles: Role[] | undefined) => vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(roles);

  afterEach(() => vi.restoreAllMocks());

  it('lets any signed-in user through when the route declares no roles', () => {
    requireRoles(undefined);
    expect(guard.canActivate(contextFor({ role: Role.STUDENT }))).toBe(true);
  });

  it('allows a user whose role is listed', () => {
    requireRoles([Role.INSTRUCTOR, Role.ADMIN]);
    expect(guard.canActivate(contextFor({ role: Role.ADMIN }))).toBe(true);
  });

  it('rejects a user whose role is not listed with 403 Forbidden', () => {
    requireRoles([Role.ADMIN]);
    expect(() => guard.canActivate(contextFor({ role: Role.STUDENT }))).toThrow(ForbiddenException);
  });

  it('rejects a request with no user on a role-protected route', () => {
    requireRoles([Role.ADMIN]);
    expect(() => guard.canActivate(contextFor(undefined))).toThrow(ForbiddenException);
  });
});
