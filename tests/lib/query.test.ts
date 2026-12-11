import { describe, it, expect } from 'vitest';
import { buildQuery } from '@/shared/lib/query';

describe('buildQuery', () => {
  it('returns an empty string for no params', () => {
    expect(buildQuery()).toBe('');
    expect(buildQuery({})).toBe('');
  });

  it('drops null and undefined but keeps falsy values', () => {
    expect(buildQuery({ a: 1, b: undefined, c: null, d: 0, e: false, f: '' })).toBe('a=1&d=0&e=false&f=');
  });

  it('encodes keys and values', () => {
    expect(buildQuery({ q: 'a b&c' })).toBe('q=a+b%26c');
  });
});
