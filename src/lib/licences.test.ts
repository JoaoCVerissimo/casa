import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { licencePage, licences } from './licences';

const { dependencies } = JSON.parse(readFileSync('package.json', 'utf8')) as { dependencies: Record<string, string> };

describe('what other people have made', () => {
  const all = licences();
  it('has the words of everybody whose work is in here', () => {
    for (const name of Object.keys(dependencies)) {
      const it = all.find((one) => one.name.startsWith(`${name} `));
      expect(it, name).toBeTruthy();
      expect(it!.licence, name).not.toBe('');
      expect(it!.from, name).toMatch(/^https:\/\//);
      // A new package that comes without a file for that needs one in `src/data/licences/`.
      expect(it!.texts.join('').length, `the words of ${name}`).toBeGreaterThan(300);
    }
  });
  it('has those who are only in here because somebody else needs them', () => {
    expect(all.some((it) => it.name.startsWith('@noble/hashes '))).toBe(true);
    // But not what is only there to build the site.
    expect(all.length).toBeLessThan(40);
  });
  it('has the stars, the coasts, and the letters for paper', () => {
    const page = licencePage(all);
    expect(page).toContain('Copyright (c) 2015, Olaf Frohn');
    expect(page).toContain('Copyright 2013-2019 Michael Bostock');
    expect(page).toContain('Copyright (c) 2019-2023 Don Cross');
    expect(page).toContain('GNU GENERAL PUBLIC LICENSE');
    expect(page).toContain('Copyright 2017 The EB Garamond Project Authors');
    expect(page).toContain('Copyright 2015 The Courier Prime Project Authors');
  });
  it('says nothing twice', () => {
    const page = licencePage([
      { name: 'one 1.0', licence: 'MIT', from: '', texts: ['You may\ndo that.'] },
      { name: 'two 1.0', licence: 'MIT', from: '', texts: ['You may do that.', 'Please say so.'] },
    ]);
    expect(page.match(/You may\s+do that\./g)).toHaveLength(1);
    expect(page).toContain('The same words as for one 1.0.\n\nPlease say so.');
  });
});
