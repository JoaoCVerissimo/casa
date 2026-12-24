import { describe, expect, it } from 'vitest';
import { ago } from './news';

describe('how old a story is', () => {
  const now = Date.UTC(2026, 11, 24, 1);
  const [minute, hour, day] = [60_000, 3_600_000, 86_400_000];
  it('is said the way people say it', () => {
    expect(ago(now, now)).toBe('just now');
    expect(ago(now, now - 20 * minute)).toBe('20 minutes ago');
    expect(ago(now, now - 61 * minute)).toBe('an hour ago');
    expect(ago(now, now - 5 * hour)).toBe('5 hours ago');
    expect(ago(now, now - 30 * hour)).toBe('a day ago');
    expect(ago(now, now - 3 * day)).toBe('3 days ago');
  });
  it('is a date after a week, with a year when it is not this one any more', () => {
    expect(ago(now, now - 10 * day)).toBe('14 December');
    expect(ago(now, now - 400 * day)).toBe('19 November 2025');
  });
  it('never comes from the future, even if somebody’s clock is wrong', () => {
    expect(ago(now, now + 5 * minute)).toBe('just now');
  });
});
