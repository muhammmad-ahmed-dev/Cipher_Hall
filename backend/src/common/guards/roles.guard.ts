import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ROLES_KEY } from '../decorators.js';
import type { AuthUser, Role } from '../enums.js';

/**
 * Role-based authorization. Runs after JwtAuthGuard.
 * A route without @Roles() is open to any authenticated user.
 * Returns 403 Forbidden (not 401) when the user is known but lacks the role.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) return true;

    const user = context.switchToHttp().getRequest<Request & { user?: AuthUser }>().user;
    if (!user || !required.includes(user.role)) {
      throw new ForbiddenException(`This action requires one of these roles: ${required.join(', ')}`);
    }
    return true;
  }
}
