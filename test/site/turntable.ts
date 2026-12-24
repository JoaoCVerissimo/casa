import type { Locator, Page } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Written } from '../../src/music/records';
import { expect, PATIENT } from './kit';

const folder = fileURLToPath(new URL('../../src/music/records/', import.meta.url));
/** Every record in the house, in the order they stand in the crate. A new one gets tested without anybody doing anything. */
export const RECORDS = readdirSync(folder, { withFileTypes: true })
  .filter((it) => it.isDirectory())
  .map(({ name }) => ({ id: name, ...(JSON.parse(readFileSync(`${folder}${name}/record.json`, 'utf8')) as Written) }))
  .sort((a, b) => b.added.localeCompare(a.added) || a.title.localeCompare(b.title));
/** The ones that have their music here, and the ones that YouTube plays. */
export const HEARD = RECORDS.filter((r) => r.sides[0]![0]!.file);
export const FILMED = RECORDS.filter((r) => !HEARD.includes(r));

export const player = (page: Page) => page.locator('[data-music=player]');
export const records = (page: Page) => page.locator('[data-music=records]');
/** What a sheet has to say. The line for links has a voice of its own. */
export const says = (place: Locator) => place.locator('.says:not(.paste *)');
export const state = (page: Page) => page.evaluate(() => ({ ...window.deck.state, playing: window.deck.playing, side: window.deck.on?.side, album: window.deck.on?.album.id }));

/** Waits until the needle is in the groove, and the record goes around as fast as it is meant to. */
export const plays = (page: Page) =>
  expect.poll(() => page.evaluate(() => {
    const { down, speed, rpm, pitch, held } = window.deck.state;
    return down && !held && Math.abs(speed / (((rpm === 33 ? 100 / 3 : rpm) / 60) * (1 + pitch / 100)) - 1) < 0.0005;
  }), { message: 'the record should play', timeout: 20_000 * PATIENT }).toBe(true);
