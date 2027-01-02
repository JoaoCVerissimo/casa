import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { HIGH, LOW } from '../notes.ts';
import { tooMuch } from '../reach.ts';
import { score, steps, strokes } from '../score.ts';
import { PIECES } from './index';

describe('the shelf next to the piano', () => {
  it('has every folder on it, the easiest ones first', () => {
    const folders = readdirSync(fileURLToPath(new URL('.', import.meta.url)), { withFileTypes: true }).filter((f) => f.isDirectory()).map((f) => f.name);
    expect(PIECES.map((p) => p.id).sort()).toEqual(folders.sort());
    expect(PIECES.map((p) => p.level)).toEqual(PIECES.map((p) => p.level).sort());
    expect(PIECES[0]!.level).toBe(1);
  });
  it('has no title twice', () => expect(new Set(PIECES.map((p) => p.title)).size).toBe(PIECES.length));
});

describe.each(PIECES.map((p) => [p.title, p] as const))('%s', (_, piece) => {
  // It complains itself if a bar does not add up.
  const it_ = score(piece);
  it('has bars that add up, and keys that are on the piano', () => {
    expect(it_.bars.length).toBeGreaterThan(3);
    for (const s of strokes(it_)) {
      expect(s.key).toBeGreaterThanOrEqual(LOW);
      expect(s.key).toBeLessThanOrEqual(HIGH);
    }
  });
  it('asks no hand for something impossible', () => expect([...tooMuch(it_, 'right'), ...tooMuch(it_, 'left')]).toEqual([]));
  it('says which finger, for every note', () => expect(strokes(it_).filter((s) => !s.finger && !repeated(s))).toEqual([]));
  it('never asks both hands for the same key at the same time', () => {
    for (const { strokes } of steps(it_)) expect(new Set(strokes.map((s) => s.key)).size).toBe(strokes.length);
  });
  it('ends with both hands at the same time', () => {
    const [r, l] = [it_.right.at(-1)!, it_.left.at(-1)!];
    expect(r.at + r.long).toBe(l.at + l.long);
  });
  it('may be in here, and says why', () => {
    const { lived, composer, rights, source, from, text, year } = piece;
    if (lived) {
      expect(new Date().getFullYear() - lived[1]).toBeGreaterThan(70);
      expect(rights).toContain(String(lived[1]));
    } else {
      expect(composer).toBe('Traditional');
      expect(rights).toMatch(/^(Traditional|Nobody knows who made it), so it belongs to everybody\./);
    }
    expect(source).toMatch(/^https:\/\//);
    for (const words of [from, text, year]) expect(words.length).toBeGreaterThan(3);
    expect(text + rights + from).not.toContain('!');
  });

  /** A note that is played again straight away keeps its finger, so nobody has to write it down twice. */
  function repeated({ hand, at, key }: { hand: 'right' | 'left'; at: number; key: number }): boolean {
    const all = it_[hand];
    const i = all.findIndex((e) => e.at === at);
    return all[i - 1]?.notes.some((n) => n.key === key) ?? false;
  }
});
