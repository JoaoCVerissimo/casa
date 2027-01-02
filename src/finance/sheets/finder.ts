import { h } from '../../casa/dom';
import { finder as shelf } from '../../casa/finder';
import { letters, names, search, symbolic, where, type Named } from '../market/names';

/** How many there are at once. More of them would not fit below the field. */
const MOST = 8;

/** Looks up what is traded somewhere. */
export const finder = (label: string, hint: string, pick: (it: Named) => void): HTMLElement =>
  shelf(label, hint, {
    none: 'Nothing by that name. Try its short name at the stock exchange, like EDP or VWCE.',
    // The list is on its way before anybody has thought of a name.
    ready: () => void names().catch(() => undefined),
    async look(text) {
      let lost: unknown;
      const known = search(await names().catch((e: unknown) => ((lost = e), [])), text, MOST);
      // There is more in the world than on the list.
      const symbol = known.length && !text.includes(':') ? null : symbolic(text);
      // Without the list, whoever knows how something is called on its exchange can still get there. Nobody else can.
      if (lost && !symbol) throw lost;
      return [
        ...known.map((it) => ({ says: [h('span', { class: it.live ? 'on' : '' }, it.name), h('small', null, `${letters(it.symbol)}, ${where(it.symbol)}`)], does: `opens ${it.name}`, take: () => pick(it) })),
        ...(symbol && !known.some((it) => it.symbol === symbol) ? [{ says: h('span', null, `Ask TradingView for ${symbol}`), does: `asks TradingView for ${symbol}`, take: () => pick({ symbol, name: symbol }) }] : []),
      ];
    },
  });
