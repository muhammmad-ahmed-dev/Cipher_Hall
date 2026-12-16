import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PaginationQueryDto, paginate } from './pagination.dto.js';

describe('PaginationQueryDto', () => {
  it('defaults to page 1 and 12 items', () => {
    const dto = plainToInstance(PaginationQueryDto, {});
    expect(dto.page).toBe(1);
    expect(dto.limit).toBe(12);
  });

  it('coerces numeric query strings', () => {
    const dto = plainToInstance(PaginationQueryDto, { page: '3', limit: '25' });
    expect(dto).toMatchObject({ page: 3, limit: 25 });
  });

  it('rejects limits above 100 and non-integer or too-small pages', async () => {
    const tooBig = await validate(plainToInstance(PaginationQueryDto, { limit: '101' }));
    expect(tooBig.some((e) => e.property === 'limit')).toBe(true);

    const badPage = await validate(plainToInstance(PaginationQueryDto, { page: '0' }));
    expect(badPage.some((e) => e.property === 'page')).toBe(true);

    const fractional = await validate(plainToInstance(PaginationQueryDto, { limit: '2.5' }));
    expect(fractional.some((e) => e.property === 'limit')).toBe(true);
  });

  it('accepts the boundary values', async () => {
    const errors = await validate(plainToInstance(PaginationQueryDto, { page: '1', limit: '100' }));
    expect(errors).toHaveLength(0);
  });
});

describe('paginate', () => {
  it('computes total pages by rounding up', () => {
    const page = paginate(['a', 'b'], 25, 2, 10);
    expect(page).toEqual({ items: ['a', 'b'], total: 25, page: 2, limit: 10, totalPages: 3 });
  });

  it('reports at least one page for an empty result', () => {
    expect(paginate([], 0, 1, 12)).toEqual({ items: [], total: 0, page: 1, limit: 12, totalPages: 1 });
  });
});
