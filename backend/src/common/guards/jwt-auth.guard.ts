import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectDataSource } from '@nestjs/typeorm';
import type { Request } from 'express';
import { DataSource } from 'typeorm';
import { IS_PUBLIC_KEY } from '../decorators.js';
import type { AuthUser, Role } from '../enums.js';

interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
  name: string;
}

/**
 * Global authentication guard.
 * 1. Routes marked @Public() pass through (but a valid token is still decoded if present).
 * 2. Otherwise a "Bearer <jwt>" header is required and verified with JWT_SECRET.
 * 3. The user must still exist and be active, so a deactivated account loses access
 *    immediately instead of when its token expires.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    @InjectDataSource() private readonly db: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()]);
    const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const token = this.extractToken(req);

    if (!token) {
      if (isPublic) return true;
      throw new UnauthorizedException('Authentication token is missing');
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      if (isPublic) return true;
      throw new UnauthorizedException('Invalid or expired token');
    }

    const rows: { is_active: boolean; role: Role; full_name: string }[] = await this.db.query(
      'SELECT is_active, role, full_name FROM users WHERE id = $1',
      [payload.sub],
    );
    if (!rows.length || !rows[0].is_active) {
      if (isPublic) return true;
      throw new UnauthorizedException('Account is disabled or no longer exists');
    }

    // Role is read from the database, so a role change takes effect immediately.
    req.user = { id: payload.sub, email: payload.email, role: rows[0].role, fullName: rows[0].full_name };
    return true;
  }

  private extractToken(req: Request): string | undefined {
    const [type, token] = req.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' && token ? token : undefined;
  }
}
