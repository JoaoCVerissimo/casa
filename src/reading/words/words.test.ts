import { readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { plain, type Tongue, tongueOf } from './bases';
import { wordAt, wordBeside } from './pick';
import { type Entry, type Fetch, meanings } from './words';

const read = <T>(at: string): T => JSON.parse(readFileSync(new URL(at, import.meta.url), 'utf8')) as T;
/** The real dictionaries, from the disk. */
function shelf(tongue: Tongue): Fetch {
  const first = read<string[]>(`./${tongue}/first.json`);
  return async (word) => {
    const n = Math.max(0, first.findLastIndex((it) => it <= plain(word)));
    return read<Record<string, Entry>>(`./${tongue}/words-${tongue}-${String(n).padStart(3, '0')}.json`);
  };
}
const shelves = { en: shelf('en'), pt: shelf('pt') };
const names = async (word: string, tongue: Tongue, begins = false) => (await meanings(word, tongue, shelves[tongue], begins)).map((m) => m.word);

describe('a word in a book', () => {
  const text = '“Good-humoured?” said he. ’Tis the ghosts’ hour; I don’t won­der.\nScrooge’s ‘nephew’ laughed, nothin’ more.';
  const at = (some: string, more = 1) => wordAt(text, text.indexOf(some) + more);

  it('is what is between two gaps, without the quotes around it', () => {
    expect(at('humoured')?.word).toBe('Good-humoured');
    expect(at('don’t', 4)?.word).toBe('don’t');
    expect(at('nephew')?.word).toBe('nephew');
    expect(at('nothin')?.word).toBe('nothin’');
    expect(at('Scrooge')?.word).toBe('Scrooge’s');
    expect(at('ghosts')?.word).toBe('ghosts');
    expect(at('Tis')?.word).toBe('’Tis');
  });
  it('is still one if somebody has written down where it may be broken', () => {
    const it = at('der.');
    expect(it?.word).toBe('wonder');
    expect(text.slice(it!.from, it!.to)).toBe('won­der');
  });
  it('knows whether its capital means anything', () => {
    expect(at('Tis')?.begins).toBe(true);
    expect(at('Scrooge')?.begins).toBe(true);
    expect(at('ghosts')?.begins).toBe(false);
    expect(wordAt('He met Mary.', 8)?.begins).toBe(false);
  });
  it('is none where there is none', () => {
    expect(wordAt('one — two', 5)).toBeNull();
    expect(wordAt('In 1843 …', 6)).toBeNull();
    expect(wordAt('', 0)).toBeNull();
  });
  it('has one after it and one before it, as far as the page goes', () => {
    const some = 'One two three four';
    const two = wordAt(some, 5)!;
    expect(wordBeside(some, two, 1, [0, some.length])?.word).toBe('three');
    expect(wordBeside(some, two, -1, [0, some.length])?.word).toBe('One');
    expect(wordBeside(some, null, 1, [4, some.length])?.word).toBe('two');
    expect(wordBeside(some, two, 1, [0, 7])).toBeNull();
  });
});

describe('the English dictionary', () => {
  it('finds the word that another one comes from', async () => {
    const from: [string, string][] = [
      ['stories', 'story'], ['wolves', 'wolf'], ['hoped', 'hope'], ['hopped', 'hop'], ['controlled', 'control'], ['lying', 'lie'], ['died', 'die'], ['happiest', 'happy'], ['children’s', 'child'],
      ['saw', 'see'], ['was', 'be'], ['men', 'man'], ['went', 'go'], ['seest', 'see'], ['hath', 'have'], ['shouldst', 'should'], ['stooped', 'stoop'], ['nothin’', 'nothing'],
    ];
    for (const [word, base] of from) expect(await names(word, 'en'), word).toContain(base);
  });
  it('says what it comes from before what it also happens to be', async () => {
    expect((await names('saw', 'en'))[0]).toBe('see');
    expect(await names('found', 'en')).toEqual(['find', 'found']);
  });
  it('knows the small words, and does not take them for a gas', async () => {
    for (const word of ['the', 'and', 'with', 'which', 'that', 'shall', 'upon', 'thou']) expect(await names(word, 'en'), word).toEqual([word]);
    const [he] = await meanings('He', 'en', shelves.en);
    expect(he!.word).toBe('he');
    expect(he!.senses[0]![1]).toBe('pron');
    expect(JSON.stringify(he)).not.toContain('helium');
  });
  it('takes two words apart that have grown together, and two halves that nobody knows as one', async () => {
    expect(await names('don’t', 'en')).toEqual(['do', 'not']);
    expect(await names('’Tis', 'en', true)).toEqual(['it', 'be']);
    expect(await names('ghost-candle', 'en')).toEqual(['ghost', 'candle']);
  });
  it('tells a country from a bird', async () => {
    expect((await names('Turkey', 'en'))[0]).toBe('Turkey');
    expect((await names('turkey', 'en'))[0]).toBe('turkey');
    expect((await names('Turkey', 'en', true))[0]).toBe('turkey');
  });
  it('reads both sides of the ocean', async () => {
    for (const [word, base] of [['colour', 'color'], ['neighbours', 'neighbour'], ['realised', 'realise'], ['theatre', 'theater']] as const) expect(await names(word, 'en'), word).toContain(base);
  });
  it('makes nothing up', async () => {
    for (const word of ['Filby', 'Weena', 'qwrtz', 'blorfing', 'constructor', 'toString']) expect(await names(word, 'en'), word).toEqual(word === 'constructor' ? ['constructor'] : []);
  });
});

describe('the Portuguese dictionary', () => {
  it('finds the word that another one comes from', async () => {
    const from: [string, string][] = [
      ['fizeram', 'fazer'], ['disse', 'dizer'], ['fui', 'ir'], ['fui', 'ser'], ['é', 'ser'], ['tinha', 'ter'], ['cheguei', 'chegar'], ['fiquei', 'ficar'], ['começou', 'começar'], ['sintamos', 'sentir'], ['conduz', 'conduzir'], ['passeia', 'passear'], ['supôs', 'supor'], ['pôs', 'pôr'],
      ['homens', 'homem'], ['ações', 'ação'], ['sociais', 'social'], ['anarquistas', 'anarquista'], ['burguesas', 'burguês'], ['nenhumas', 'nenhum'], ['longuíssima', 'longo'],
    ];
    for (const [word, base] of from) expect(await names(word, 'pt'), word).toContain(base);
  });
  it('lets go of what hangs on behind a verb', async () => {
    for (const [word, base] of [['deu-lhe', 'dar'], ['fazê-lo', 'fazer'], ['amá-la', 'amar'], ['dir-se-ia', 'dizer'], ['fi-lo', 'fazer'], ['chamava-se', 'chamar']] as const) expect((await names(word, 'pt'))[0], word).toBe(base);
  });
  it('reads how people wrote before, and how they write now', async () => {
    for (const [word, base] of [['direcção', 'direção'], ['óptimo', 'ótimo'], ['acções', 'ação'], ['secretaría', 'secretaria']] as const) expect((await names(word, 'pt'))[0], word).toBe(base);
  });
});

describe('the pages of the dictionaries', () => {
  for (const tongue of ['en', 'pt'] as const) {
    it(`are in order, and small enough to be sent for one by one (${tongue})`, () => {
      const dir = new URL(`./${tongue}/`, import.meta.url);
      const files = readdirSync(dir).filter((f) => f.startsWith('words-')).sort();
      const first = read<string[]>(`./${tongue}/first.json`);
      expect(files.length).toBe(first.length);
      expect([...first].sort()).toEqual(first);
      for (const [i, file] of files.entries()) {
        expect(statSync(new URL(file, dir)).size, file).toBeLessThan(140_000);
        const words = Object.keys(read<Record<string, Entry>>(`./${tongue}/${file}`)).map(plain);
        expect(words.every((w) => w >= first[i]! && (i + 1 === first.length || w < first[i + 1]!)), file).toBe(true);
      }
    });
  }
  it('are only there for the languages there are', () => {
    expect([tongueOf('en-GB'), tongueOf('pt-PT'), tongueOf('PT'), tongueOf('de'), tongueOf('')]).toEqual(['en', 'pt', 'pt', null, null]);
  });
});
