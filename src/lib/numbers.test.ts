import { describe, expect, it } from 'vitest';
import { bytes, change, many, price, read } from './numbers';

describe('reading numbers', () => {
  it('understands how people write them', () => {
    for (const [text, value] of [['12', 12], ['1,234.5', 1234.5], ['1.234,5', 1234.5], ['1 234,5', 1234.5], ['0,5', 0.5], ['.5', 0.5], [',5', 0.5], ['1,234', 1234], ['0,125', 0.125], ['12,5', 12.5], ['100,000,000', 1e8], ['1.000.000', 1e6], ['-3', -3], ['−3', -3], ['+7', 7], ['1.5', 1.5]] as const) expect(read(text), text).toBe(value);
  });
  it('does not make numbers up', () => {
    for (const text of ['', ' ', 'abc', '1,2,3', '1.2.3', '--1', '1e5', '12px', '.', ',', '1,23,456.7.8']) expect(read(text), text).toBeNull();
  });
});

describe('writing numbers', () => {
  it('gives a price as many decimals as it needs', () => {
    expect(price(44406.4, 'EUR')).toBe('€44,406');
    expect(price(41.6712, 'USD')).toBe('$41.67');
    expect(price(0.00044406, 'EUR')).toBe('€0.000444');
    expect(price(0, 'EUR')).toBe('€0.00');
  });
  it('signs a change', () => {
    expect(change(0.0564)).toBe('+5.6%');
    expect(change(-0.0041)).toBe('−0.4%');
    expect(change(0.0001)).toBe('0.0%');
    expect(change(12.345)).toBe('+1,235%');
  });
  it('knows sizes', () => {
    expect(bytes(0)).toBe('0 bytes');
    expect(bytes(1)).toBe('1 byte');
    expect(bytes(2_400_000)).toBe('2.4 MB');
    expect(bytes(24_600_000)).toBe('25 MB');
    expect(many(1, 'file')).toBe('one file');
    expect(many(1200, 'file')).toBe('1,200 files');
  });
});
