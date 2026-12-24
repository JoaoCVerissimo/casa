import type { El } from './markup.ts';

/**
 * What a publisher's style sheet has to say about single words. Many books do not write that something is in italics, they
 * write that it is of class `c14`. Everything else in there would only get in the way of how books look in here.
 */
export interface Style {
  italic?: boolean;
  bold?: boolean;
  /** Small capitals. */
  small?: boolean;
  /** Above the line, or below it. */
  raised?: 1 | -1;
  align?: 'center' | 'right';
  hidden?: boolean;
}
export type Sheet = Map<string, Style>;

/** What a few lines of CSS say. */
function said(body: string): Style {
  const it: Style = {};
  for (const line of body.split(';')) {
    const cut = line.indexOf(':');
    if (cut < 0) continue;
    const name = line.slice(0, cut).trim().toLowerCase();
    const value = line.slice(cut + 1).replace(/!important/i, '').trim().toLowerCase();
    if (name === 'font-style') it.italic = /italic|oblique/.test(value);
    else if (name === 'font-weight') it.bold = /^bold|^[6-9]00/.test(value);
    else if (name === 'font') {
      if (/italic|oblique/.test(value)) it.italic = true;
      if (/bold|\b[6-9]00\b/.test(value)) it.bold = true;
    } else if (name === 'font-variant' || name === 'font-variant-caps') it.small = value.includes('small-caps');
    else if (name === 'vertical-align') it.raised = value === 'super' || value === 'text-top' ? 1 : value === 'sub' ? -1 : undefined;
    else if (name === 'text-align') it.align = value === 'center' || value === 'right' ? value : undefined;
    else if (name === 'display') it.hidden = value === 'none';
  }
  return it;
}

/** Reads a style sheet. Only rules for a tag or a class count, because everything else depends on where something is. */
export function sheetOf(css: string, sheet: Sheet = new Map()): Sheet {
  const text = css.replace(/\/\*[^]*?\*\//g, '').replace(/@(?:import|charset|namespace)[^;]*;/g, '');
  // Blocks like @media and @font-face have rules, or none at all. They all go.
  let flat = '';
  for (let i = 0, deep = 0, skip = false; i < text.length; i++) {
    const c = text[i]!;
    if (c === '@' && !deep) skip = true;
    if (!skip) flat += c;
    if (c === '{') deep++;
    if (c === '}' && --deep <= 0) {
      deep = 0;
      skip = false;
    }
  }
  for (const [, names, body] of flat.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const it = said(body!);
    if (!Object.keys(it).length) continue;
    for (const raw of names!.split(',')) {
      const name = raw.trim().toLowerCase();
      if (/^(?:[a-z][a-z\d]*)?(?:\.[\w-]+)?$/.test(name) && name) sheet.set(name, { ...sheet.get(name), ...it });
    }
  }
  return sheet;
}

/** How one element is meant to look. */
export function styleOf(el: El, sheet: Sheet): Style {
  const it: Style = {};
  const add = (more?: Style) => {
    if (more) for (const [k, v] of Object.entries(more)) if (v !== undefined) Object.assign(it, { [k]: v });
  };
  if (sheet.size) {
    add(sheet.get(el.name));
    for (const name of el.attrs.class?.toLowerCase().split(/\s+/) ?? []) {
      add(sheet.get(`.${name}`));
      add(sheet.get(`${el.name}.${name}`));
    }
  }
  if (el.attrs.style) add(said(el.attrs.style));
  return it;
}
