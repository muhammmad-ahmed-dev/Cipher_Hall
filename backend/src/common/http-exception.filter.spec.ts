import { ArgumentsHost, BadRequestException, HttpStatus, Logger, NotFoundException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { AllExceptionsFilter } from './http-exception.filter.js';

function run(exception: unknown) {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  const host = {
    switchToHttp: () => ({ getResponse: () => res, getRequest: () => ({ method: 'GET', url: '/api/test' }) }),
  } as unknown as ArgumentsHost;
  new AllExceptionsFilter().catch(exception, host);
  return { status: res.status.mock.calls[0][0], body: res.json.mock.calls[0][0] };
}

const dbError = (code: string) =>
  new QueryFailedError('SELECT secret FROM users', [], Object.assign(new Error('driver detail'), { code }));

describe('AllExceptionsFilter', () => {
  beforeEach(() => vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined));
  afterEach(() => vi.restoreAllMocks());

  it('keeps the status and message of an HTTP exception', () => {
    const { status, body } = run(new NotFoundException('Course not found'));
    expect(status).toBe(HttpStatus.NOT_FOUND);
    expect(body).toMatchObject({ statusCode: 404, error: 'NOT_FOUND', message: 'Course not found', path: '/api/test' });
  });

  it('keeps every validation message', () => {
    const { body } = run(new BadRequestException({ message: ['email is required', 'password is too short'] }));
    expect(body.message).toEqual(['email is required', 'password is too short']);
  });

  it.each([
    ['23505', HttpStatus.CONFLICT],
    ['23503', HttpStatus.BAD_REQUEST],
    ['22P02', HttpStatus.BAD_REQUEST],
    ['23514', HttpStatus.BAD_REQUEST],
  ])('maps database error %s to %i without leaking SQL', (code, expected) => {
    const { status, body } = run(dbError(code));
    expect(status).toBe(expected);
    expect(JSON.stringify(body)).not.toMatch(/SELECT|driver detail/);
  });

  it('hides the details of an unexpected error behind a 500', () => {
    const { status, body } = run(new Error('connection string leaked'));
    expect(status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(body.message).toBe('Internal server error');
  });
});
