import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';

/**
 * Global exception filter: every error leaves the API in one JSON shape
 *   { statusCode, error, message, path, timestamp }
 * and database constraint violations become meaningful 4xx responses
 * instead of leaking SQL details as a 500.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      message = typeof body === 'string' ? body : ((body as { message?: string | string[] }).message ?? exception.message);
    } else if (exception instanceof QueryFailedError) {
      const code = (exception as QueryFailedError & { driverError?: { code?: string } }).driverError?.code;
      if (code === '23505') {
        status = HttpStatus.CONFLICT;
        message = 'A record with these details already exists';
      } else if (code === '23503') {
        status = HttpStatus.BAD_REQUEST;
        message = 'Referenced record does not exist or is still in use';
      } else if (code === '22P02') {
        status = HttpStatus.BAD_REQUEST;
        message = 'Invalid identifier format';
      } else if (code === '23514') {
        status = HttpStatus.BAD_REQUEST;
        message = 'Value violates a data rule';
      }
    }

    if (status >= 500) {
      this.logger.error(`${req.method} ${req.url}`, exception instanceof Error ? exception.stack : String(exception));
    }

    res.status(status).json({
      statusCode: status,
      error: HttpStatus[status] ?? 'Error',
      message,
      path: req.url,
      timestamp: new Date().toISOString(),
    });
  }
}
