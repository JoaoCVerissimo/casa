import { choice, field, h, key, tick } from '../../casa/dom';
import { weather } from '../weather';
import { SPEEDS, teller } from './teller';

/** Everything one can choose about being read to. The open book has it, and so does the radio. */

const NAPS = [['', 'Never'], ['15', '15 min'], ['30', '30 min'], ['60', '1 hour'], ['chapter', 'The chapter']] as const;

/** What to do if a voice sounds like a machine. */
function better(): string {
  const { platform = '', userAgent = '' } = navigator;
  if (/iphone|ipad/i.test(userAgent) || (/mac/i.test(platform) && navigator.maxTouchPoints > 1)) return 'Better voices are free. Look for “Voices” in the Accessibility settings.';
  if (/mac/i.test(platform)) return 'Better voices are free. Look for “System voice” in the Accessibility settings of this Mac.';
  if (/win/i.test(platform)) return 'There are more voices in the Speech settings of Windows, and Edge brings good ones of its own.';
  if (/android/i.test(userAgent)) return 'Better voices are free. Look for “Text-to-speech” in the settings.';
  return '';
}

/** The key that lets a voice from the internet read. It is only there if nobody else can. */
export function consent(then: () => void): HTMLElement {
  const it = h('div', { class: 'row' }, key('Let it read over the internet', () => {
    teller.agree();
    // The key goes away, and whoever has pressed it on a keyboard should not get lost.
    then();
  }));
  const write = () => (it.hidden = !teller.asks);
  teller.listen((news) => news === 'state' && write());
  write();
  return it;
}

/** `asks` is false where that key is somewhere else already. */
export function controls(asks = true): HTMLElement {
  const who = h('select', { onchange: () => teller.by(who.value) });
  const hint = h('small');
  const whose = field('Who reads', who, null);
  whose.append(hint);
  const pace = choice('How fast', SPEEDS.map((s) => [String(s), String(s)] as const), String(teller.speed), (v) => (teller.speed = Number(v)), true);
  const loud = h('input', { type: 'range', class: 'level plain', min: '0', max: '100', oninput: () => (teller.loud = Number(loud.value) / 100) });
  const nap = choice('Fall asleep after', NAPS, '', (v) => (teller.nod = v === 'chapter' ? v : v ? Number(v) : null), true);
  const sounds = h('div', { class: 'row chips' }, (['fire', 'rain'] as const).map((sort) => tick(sort === 'fire' ? 'Hear the fire' : 'Hear the rain', weather.on(sort), (on) => weather.turn(sort, on)).el));

  let written = '';
  const write = () => {
    const { volume, voices, voice, person, recorded } = teller;
    const all = [...(recorded ? [['person', volume!.sound ? 'The recording' : `A person: ${volume!.heard!.by}`] as const] : []), ...voices.map((v) => [v.id, `${v.name}, this computer${v.far ? ', over the internet' : ''}`] as const)];
    const now = `${volume?.id} ${all.map(([id]) => id)}`;
    if (now !== written) {
      written = now;
      who.replaceChildren(...all.map(([value, text]) => h('option', { value }, text)));
    }
    who.value = person ? 'person' : (voice?.id ?? '');
    who.disabled = all.length < 2;
    whose.hidden = !all.length;
    hint.textContent = person
      ? volume!.sound ? '' : 'Volunteers of LibriVox have recorded it, and given it to everybody. It comes from archive.org while you listen.'
      : voice?.far ? 'This voice does not live in your computer. Your browser sends the text to whoever made it.' : better();
    hint.hidden = !hint.textContent;
    pace.value = String(teller.speed);
    loud.value = String(Math.round(teller.loud * 100));
    nap.value = NAPS.find(([v]) => v === (teller.sleep === 'chapter' ? 'chapter' : String(teller.sleep?.minutes ?? '')))?.[0] ?? '';
  };
  teller.listen((news) => news === 'state' && write());
  write();
  const all: HTMLElement = h('div', { class: 'stack listening', tabIndex: -1 }, whose, asks && consent(() => all.focus()), pace.el, field('How loud', loud), nap.el, sounds);
  return all;
}
