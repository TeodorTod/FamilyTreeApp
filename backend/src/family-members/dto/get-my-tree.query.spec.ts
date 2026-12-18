import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { GetMyTreeQuery, toCsvArray } from './get-my-tree.query';

describe('toCsvArray', () => {
  it('normalizes repeated comma-separated query values', () => {
    expect(toCsvArray(['id, role', ' firstName ,', '', 'lastName'])).toEqual([
      'id',
      'role',
      'firstName',
      'lastName',
    ]);
  });

  it('ignores a non-string query value', () => {
    expect(toCsvArray(undefined)).toEqual([]);
  });
});

describe('GetMyTreeQuery', () => {
  it('rejects unsupported relation inclusions', async () => {
    const query = plainToInstance(GetMyTreeQuery, {
      with: 'profile,user',
    });

    const errors = await validate(query);
    expect(errors.map((error) => error.property)).toContain('with');
  });

  it('rejects fields outside the allowed selection', async () => {
    const query = plainToInstance(GetMyTreeQuery, {
      fields: 'id,password',
    });

    const errors = await validate(query);
    expect(errors.map((error) => error.property)).toContain('fields');
  });
});
