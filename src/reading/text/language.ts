/** Which language a text is in, for files that don't say so. The voice has to know. */

/** Small words that turn up in nearly every sentence of one language, and hardly in the others. */
const COMMON: Record<string, string> = {
  en: 'the and of to that was with his her not which have from they would there been their she him',
  pt: 'que não uma com para os mais como mas foi ao ele das tem à seu sua ou quando muito nos já também só pelo pela até isso ela entre depois',
  es: 'que el los una con para las del como más pero sus le ya este porque esta entre cuando muy sin sobre también hasta hay donde quien',
  fr: 'les des est une dans que qui pas pour sur plus avec ce il au par je se son mais nous vous cette tout ses était',
  de: 'der die und das den nicht von sie ist des sich mit dem ein auf eine als auch es war hatte ich noch nach wie einem über',
  it: 'che di il non un per è una sono con del si da le dei nel alla più anche come gli ma della ha questo era lui',
  nl: 'het een van en dat niet zijn met voor hij op maar was ook aan zij door over bij nog hem haar naar had wel',
};
const WORDS = Object.entries(COMMON).map(([lang, words]) => [lang, new Set(words.split(' '))] as const);

export function languageOf(text: string): string {
  const words = text.slice(0, 60_000).toLowerCase().match(/\p{L}+/gu) ?? [];
  if (words.length < 20) return '';
  const scores = WORDS.map(([lang, set]) => [lang, words.reduce((n, w) => n + (set.has(w) ? 1 : 0), 0) / words.length] as const).sort((a, b) => b[1] - a[1]);
  return scores[0]![1] > 0.08 ? scores[0]![0] : '';
}
