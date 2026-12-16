import { toCsvArray } from './get-my-tree.query';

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
