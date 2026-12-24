/** The voices a computer brings along, and which of them can be asked to read a whole book. */

/** What is needed of a `SpeechSynthesisVoice`. */
export interface Speaks {
  readonly voiceURI: string;
  readonly name: string;
  readonly lang: string;
  readonly localService: boolean;
  readonly default: boolean;
}

export interface Speaker<V extends Speaks = Speaks> {
  id: string;
  /** Without what is only there for computers. */
  name: string;
  lang: string;
  /** It does not live in this computer. Whatever it reads goes to somebody else first. */
  far: boolean;
  voice: V;
}

/** They sing, whisper, or sound like bells. That is fun for one sentence. */
const JOKES = /^(?:albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|pipe organ|superstar|trinoids|whisper|wobble|zarvox)\b/i;
/** Made for people who listen very fast, not for people who listen for pleasure. */
const TINNY = /^(?:eddy|flo|fred|grandma|grandpa|junior|kathy|ralph|reed|rocko|sandy|shelley)\b|espeak|compact/i;

const tag = (lang: string) => lang.toLowerCase().replace(/_/g, '-');
/** Everybody who can read this language, the best first. Whoever sends the text away comes last. */
export function speakers<V extends Speaks>(all: readonly V[], lang: string): Speaker<V>[] {
  const want = tag(lang);
  const [base] = want.split('-');
  const worth = (v: V) =>
    (v.localService ? 100 : 0) +
    (/premium/i.test(v.name + v.voiceURI) ? 40 : /enhanced|natural|neural|siri/i.test(v.name + v.voiceURI) ? 30 : 0) +
    // Somebody from the right country, but only if they are any good.
    (tag(v.lang) === want ? 8 : 0) +
    (v.default ? 4 : 0) -
    (TINNY.test(v.name) || TINNY.test(v.voiceURI) ? 60 : 0);
  const seen = new Set<string>();
  return all
    .filter((v) => tag(v.lang).split('-')[0] === base && !JOKES.test(v.name))
    .filter((v) => !seen.has(v.voiceURI) && seen.add(v.voiceURI))
    .map((voice, i) => ({ voice, i }))
    .sort((a, b) => worth(b.voice) - worth(a.voice) || a.i - b.i)
    .map(({ voice }): Speaker<V> => ({ id: voice.voiceURI, name: called(voice), lang: voice.lang, far: !voice.localService, voice }));
}

/** "Microsoft Sonia Online (Natural) - English (United Kingdom)" is Sonia. */
function called({ name }: Speaks): string {
  const bare = name.replace(/^(?:microsoft|google|apple)\s+/i, '').replace(/\s+online\b/i, '').replace(/\s*[-–]\s*[^-–]*\([^)]*\)\s*$/, '').replace(/\s*\((?!premium|enhanced|natural)[^)]*\)\s*$/i, '').trim();
  return bare || name;
}
