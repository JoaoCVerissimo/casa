import { choice, field, fill, h, key, tick } from '../../casa/dom';
import type { Desk } from '../../casa/desk';
import type { Hand } from '../desk';
import { deck, type Disc, type End } from '../player/deck';
import { nearest, reachOf, DISC } from '../player/groove.ts';
import type { Rpm } from '../player/works.ts';
import { ALBUMS, filmed } from '../records';
import { Films } from './film';
import { terms } from '../../casa/terms';
import { clock, letter, whose } from './words';

/** Everything the record player can do, in words. */
export function mount({ body }: Desk): Hand {
  const records = body.closest<HTMLElement>('[data-records]')!.dataset.records!;

  const title = h('h3');
  const by = h('p');
  const play = key('Play', () => (deck.playing ? deck.stop() : deck.play()));
  play.classList.add('large');
  const lift = key('Lower the needle', () => deck.do({ do: deck.state.down || deck.state.lower ? 'lift' : 'lower' }), true);
  const list = h('ol', { class: 'tracks' });
  const says = h('p', { class: 'says', role: 'status' });
  const side = h('span');
  const over = key('Turn it over', () => (films.number(deck.on?.album) ? films.next() : deck.over()), true);

  const speed = choice<string>('Speed', [['33', '33⅓'], ['45', '45']], String(deck.state.rpm), (v) => deck.do({ do: 'rpm', rpm: Number(v) as Rpm }), true);
  const slide = (label: string, low: number, high: number, step: number, change: (v: number) => void, words: (v: number) => string) => {
    const input = h('input', { type: 'range', class: 'level', min: String(low), max: String(high), step: String(step) });
    const now = h('output');
    const show = (v: number) => {
      // Whoever has it in their hand knows best where it is.
      if (Number(input.value) !== v) input.value = String(v);
      now.textContent = words(v);
      input.setAttribute('aria-valuetext', words(v));
    };
    input.addEventListener('input', () => change(Number(input.value)));
    return { el: field([label, now], input), input, show };
  };
  const pitch = slide('A little faster or slower', -8, 8, 0.1, (v) => deck.do({ do: 'pitch', pitch: Math.abs(v) < 0.25 ? 0 : v }), (v) => (v ? `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}%` : 'just right'));
  pitch.input.addEventListener('dblclick', () => deck.do({ do: 'pitch', pitch: 0 }));
  const volume = slide('Volume', 0, 10, 0.1, (v) => (deck.volume = v / 10), (v) => v.toFixed(v % 1 ? 1 : 0));
  volume.input.classList.add('plain');
  const dust = tick('Dust in the groove', deck.dust, (on) => (deck.dust = on));
  const after = (options: [End, string][]) => choice<End>('After the last note', options, deck.end, (v) => (deck.end = v), true);
  const end = after([['stop', 'Stop'], ['over', 'Turn it over once'], ['on', 'Go on and on']]);
  // The same question, for whatever has no other side, and for a list of films.
  const again = after([['stop', 'Stop'], ['on', 'Go on and on']]);
  const onward = after([['stop', 'Stop'], ['over', 'On with the list']]);
  const everywhere = tick('Just as loud in every room', deck.everywhere, (on) => (deck.everywhere = on));

  const text = h('p');
  const source = h('p', { class: 'source' });

  const films = new Films(() => {
    shown = undefined;
    tell();
  });

  const speeds = h('div', { class: 'row speeds' }, speed.el, pitch.el);
  const sides = h('div', { class: 'side' }, side, over);
  body.append(
    films.el,
    h('div', { class: 'on' }, title, by, h('p', { class: 'ways' }, h('a', { href: records }, 'Pick another record'), films.way)),
    films.line.el,
    h('div', { class: 'row main' }, play, lift),
    says,
    sides,
    list,
    volume.el,
    speeds,
    end.el,
    again.el,
    onward.el,
    h('div', { class: 'ticks' }, dust.el, everywhere.el),
    text,
    source,
  );

  /** One line for every piece of music, and how much of it is over. */
  let rows: { el: HTMLElement; go: HTMLButtonElement; time: HTMLElement; far: HTMLElement; long: number; endless?: boolean }[] = [];
  let shown: Disc | null | undefined;
  const write = () => {
    const { on } = deck;
    if (shown !== undefined && on?.album === shown?.album && on?.side === shown?.side) return;
    shown = on;
    const show = filmed(on?.album);
    const of = films.number(on?.album);
    films.write(on?.album);
    title.textContent = on?.album.title ?? 'Nothing is on';
    by.textContent = on ? whose(on.album) : '';
    rows = (on?.album.sides[on.side] ?? []).map((track, i) => {
      const time = h('span', { class: 'time' }, track.endless ? 'live' : clock(track.seconds));
      const far = h('i');
      const go = h('button', { type: 'button', onclick: () => deck.play(deck.side?.tracks[i]!.from ?? 0) }, h('span', null, track.title), time);
      return { el: h('li', null, go, far), go, time, far, long: track.seconds, endless: track.endless };
    });
    fill(list, rows.map(({ el }) => el));
    side.textContent = !on ? '' : of ? `Number ${of[0]} of ${of[1]} on the list` : on.album.sides.length > 1 ? `Side ${letter(on.side)}` : 'One side';
    over.hidden = !on || (!of && on.album.sides.length < 2);
    over.textContent = of ? 'The next one' : 'Turn it over';
    sides.hidden = show && over.hidden;
    pitch.el.hidden = dust.el.hidden = everywhere.el.hidden = show;
    // A film has no other side, unless somebody has made a record out of several.
    const single = show && on!.album.sides.length < 2;
    [end.el.hidden, again.el.hidden, onward.el.hidden] = [single, !single || !!of, !of];
    text.textContent = on?.album.text || (show ? 'The film goes on for as long as the needle is in the groove. Take the needle somewhere else, and the film goes there too. It also works the other way around.' : '');
    fill(source, on?.album.rights ?? '', on?.album.source && [' ', h('a', { href: on.album.source, target: '_blank', rel: 'noreferrer' }, on.album.id === 'youtube' ? 'Watch it on YouTube' : 'Where it comes from')],
      show && ['. It stops when you leave, because YouTube wants its films to be seen. Its ', terms(), ' apply.']);
  };

  /** What has only changed because somebody did something. */
  const tell = () => {
    const { state } = deck;
    write();
    const above = reachOf(state.swing) < DISC.edge;
    play.textContent = deck.playing ? 'Stop' : 'Play';
    play.disabled = !deck.disc && !deck.change;
    lift.textContent = state.down || state.lower ? 'Lift the needle' : 'Lower the needle';
    // Without a record underneath there is nothing to lower it onto.
    lift.disabled = !above && !(state.to !== null && state.lower);
    speed.value = String(state.rpm);
    pitch.show(state.pitch);
    volume.show(Math.round(deck.volume * 100) / 10);
    end.value = deck.end;
    again.value = deck.end === 'on' ? 'on' : 'stop';
    onward.value = deck.end === 'stop' ? 'stop' : 'over';
    dust.box.checked = deck.dust;
    everywhere.box.checked = deck.everywhere;
    const right = deck.disc?.album.speed;
    says.textContent = films.trouble || (films.coming ? 'Asking YouTube for it…' : deck.problem ? 'The music did not arrive. Are you online? Press Play to try again.'
      : deck.deaf && !filmed(deck.on?.album) ? `${deck.deaf === 'browser' ? 'This browser has no sound for the record player.' : 'I cannot find a loudspeaker here.'} It turns, but you will not hear it.`
        : state.waiting ? 'Waiting for the music…'
          : right && right !== state.rpm && state.on ? `This one is made for ${right === 33 ? '33⅓' : right}.` : '');
    says.classList.toggle('problem', deck.problem || !!films.trouble);
    move();
  };

  /** What goes on by itself. */
  const move = () => {
    const { side: cut, state } = deck;
    const here = cut && (state.down || reachOf(state.swing) < DISC.edge) && !state.carried ? nearest(cut, state.at) : -1;
    const going = state.down && state.on;
    rows.forEach(({ el, go, time, far, long, endless }, i) => {
      const now = i === here && state.at > (cut!.tracks[i]!.from - 3);
      el.classList.toggle('now', now);
      el.classList.toggle('going', now && going);
      if (now) go.setAttribute('aria-current', 'true');
      else go.removeAttribute('aria-current');
      if (endless) return;
      const gone = now ? Math.min(long, Math.max(0, state.at - cut!.tracks[i]!.from)) : 0;
      const words = now ? `${clock(gone)} / ${clock(long)}` : clock(long);
      if (time.textContent !== words) time.textContent = words;
      far.style.scale = `${(gone / long).toFixed(4)} 1`;
    });
  };

  let frame = 0;
  const run = () => {
    frame = requestAnimationFrame(run);
    if (deck.busy) move();
  };
  deck.listen(tell);
  tell();

  // `/music/player/#gymnopedie` puts that one on. Whether it plays is up to whoever is here.
  const asked = () => {
    const album = ALBUMS.find(({ id }) => id === location.hash.slice(1));
    if (album && deck.on?.album !== album) deck.put({ album, side: 0 });
    films.asked();
  };
  addEventListener('hashchange', asked);

  return {
    here(on) {
      cancelAnimationFrame(frame);
      if (on) {
        asked();
        run();
      } else films.leave();
    },
    link: (link) => films.offer(link),
  };
}
