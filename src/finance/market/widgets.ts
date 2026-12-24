import { fill, h, key } from '../../casa/dom';

/**
 * What TradingView lets everybody put on their page: charts and prices from the stock exchanges themselves, some of
 * them a quarter of an hour late. Each is an element that draws itself, and nobody else can look into it. Nothing
 * comes from there, or goes there, before somebody wants to see one.
 *
 * What there is: https://www.tradingview.com/widget-docs/
 * What a page has to keep to: https://www.tradingview.com/policies/
 */
const FROM = 'https://widgets.tradingview-widget.com/w/en/';
/** How long to wait for them, in milliseconds. */
const PATIENCE = 15_000;
const SILENT = 'TradingView does not answer. Are you online? Some browsers also keep it out, if somebody has told them to.';

export type Kind = 'mini-chart' | 'tickers' | 'ticker-tag' | 'symbol-info' | 'company-profile' | 'fundamental-data';

const coming = new Map<Kind, Promise<unknown>>();
let lost = 0;
/** Sends for the script that draws one of them. */
function fetched(kind: Kind): Promise<unknown> {
  let it = coming.get(kind);
  if (it) return it;
  it = new Promise<unknown>((done, fail) => {
    // A browser never asks twice for a script that did not arrive, unless it has another name.
    const script = h('script', { type: 'module', src: `${FROM}tv-${kind}.js${lost ? `?${lost}` : ''}` });
    const sorry = () => {
      lost++;
      coming.delete(kind);
      script.remove();
      fail(new Error(SILENT));
    };
    const late = setTimeout(sorry, PATIENCE);
    script.onerror = () => {
      clearTimeout(late);
      sorry();
    };
    void customElements.whenDefined(`tv-${kind}`).then(() => {
      clearTimeout(late);
      done(null);
    });
    document.head.append(script);
  });
  coming.set(kind, it);
  return it;
}

function drawn(kind: Kind, ways: Record<string, string>): HTMLElement {
  const it = document.createElement(`tv-${kind}`);
  for (const [k, v] of Object.entries({ theme: 'light', transparent: '', ...ways })) it.setAttribute(k, v);
  return it;
}

/** One of them. `about` says what it shows, for whoever cannot see it. */
export function widget(kind: Exclude<Kind, 'ticker-tag'>, about: string, ways: Record<string, string>): HTMLElement {
  const frame = h('figure', { class: `widget ${kind}` });
  const put = () => {
    fill(frame, drawn(kind, ways), h('figcaption', { class: 'aside' }, about));
    fetched(kind).catch(() => fill(frame, h('p', { class: 'problem' }, SILENT), key('Try again', put, true)));
  };
  put();
  return frame;
}

/** The smallest of them, for a list: only what it did today. */
export function tag(symbol: string): HTMLElement {
  const it = drawn('ticker-tag', { symbol });
  fetched('ticker-tag').catch(() => it.replaceWith('–'));
  return it;
}

/** Somebody has touched something in one of them. It would open TradingView, but we have a page for that as well. */
export function touched(on: HTMLElement, then: (symbol: string) => void): void {
  on.addEventListener('tv-link-open', (e) => {
    const { symbol } = (e as CustomEvent<{ context?: { symbol?: unknown } }>).detail?.context ?? {};
    if (typeof symbol !== 'string' || !symbol) return;
    e.preventDefault();
    then(symbol);
  });
}
