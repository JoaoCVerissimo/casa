/**
 * Writes PDFs by hand, for the tests: the way old programs did it, so that everything in them is where I want it.
 * The first thing has to be the root.
 */
export function paper(things: readonly (string | { dict: string; data: Uint8Array | string })[], { mistake = false, trailer = '' } = {}): Uint8Array<ArrayBuffer> {
  const parts: Buffer[] = [];
  let at = 0;
  const put = (it: string | Uint8Array) => {
    const b = typeof it === 'string' ? Buffer.from(it, 'latin1') : Buffer.from(it);
    parts.push(b);
    at += b.length;
  };
  put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  const starts = things.map((it, i) => {
    const start = at;
    put(`${i + 1} 0 obj\n`);
    if (typeof it === 'string') put(it);
    else {
      const data = typeof it.data === 'string' ? Buffer.from(it.data, 'latin1') : it.data;
      put(`<< ${it.dict} /Length ${data.length} >>\nstream\n`);
      put(data);
      put('\nendstream');
    }
    put('\nendobj\n');
    // A table that is wrong by a few bytes, the way many files are that somebody has sent as text.
    return start + (mistake ? 7 : 0);
  });
  const table = at;
  put(`xref\n0 ${things.length + 1}\n0000000000 65535 f \n${starts.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${things.length + 1} /Root 1 0 R ${trailer} >>\nstartxref\n${table}\n%%EOF\n`);
  return new Uint8Array(Buffer.concat(parts));
}

const box = (name: string, more: string) => `<< /Type /Annot /Subtype /Widget /T (${name}) /F 4 /DA (/Helv 11 Tf 0 g) ${more} >>`;
const look = (draws: string) => ({ dict: '/Type /XObject /Subtype /Form /BBox [0 0 14 14]', data: draws });

/**
 * A form with everything in it that a form can have: two fields for words, one of them with a word in it, and a large one,
 * a box to tick, two of which only one can be on, a list, a place for a signature, and a second page with the first name again.
 */
export function form({ trailer = '', root = '', more = [] as string[] } = {}): Uint8Array<ArrayBuffer> {
  const page = (n: number, fields: string) => `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 595] /Resources << /Font << /F 5 0 R >> >> /Contents ${n} 0 R /Annots [${fields}] >>`;
  return paper([
    `<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [8 0 R 9 0 R 10 0 R 11 0 R 12 0 R 15 0 R 16 0 R ${more.map((_, i) => `${20 + i} 0 R`).join(' ')}] /DR << /Font << /Helv 5 0 R >> >> /DA (/Helv 11 Tf 0 g) >> ${root} >>`,
    '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',
    page(6, '19 0 R 9 0 R 10 0 R 11 0 R 13 0 R 14 0 R 15 0 R 16 0 R'),
    page(7, '18 0 R'),
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    { dict: '', data: 'BT /F 12 Tf 40 540 Td (Name) Tj 0 -40 Td (Street) Tj 0 -40 Td (Anything else) Tj 0 -120 Td (I agree) Tj 0 -40 Td (By post / By hand) Tj 0 -40 Td (Country) Tj 0 -80 Td (Signature) Tj ET' },
    { dict: '', data: 'BT /F 12 Tf 40 540 Td (The name again) Tj ET' },
    // The name is there twice, and says the same in both places.
    '<< /FT /Tx /T (name) /DA (/Helv 11 Tf 0 g) /Kids [18 0 R 19 0 R] >>',
    box('street', '/FT /Tx /V (Rua do Ouro 1) /Rect [140 492 380 512] /P 3 0 R'),
    box('else', '/FT /Tx /Ff 4096 /Rect [140 380 380 470] /P 3 0 R'),
    `${box('agree', '/FT /Btn /AS /Off /V /Off /Rect [140 336 154 350] /P 3 0 R').slice(0, -2)} /AP << /N << /Yes 17 0 R >> >> >>`,
    '<< /FT /Btn /Ff 49152 /T (way) /V /Off /Kids [13 0 R 14 0 R] >>',
    '<< /Type /Annot /Subtype /Widget /Parent 12 0 R /F 4 /AS /Off /Rect [180 296 194 310] /P 3 0 R /AP << /N << /post 17 0 R >> >> >>',
    '<< /Type /Annot /Subtype /Widget /Parent 12 0 R /F 4 /AS /Off /Rect [240 296 254 310] /P 3 0 R /AP << /N << /hand 17 0 R >> >> >>',
    box('country', '/FT /Ch /Ff 131072 /Opt [[(pt) (Portugal)] [(es) (Spain)] [(fr) (France)]] /V (es) /Rect [140 252 300 272] /P 3 0 R'),
    box('sign', '/FT /Sig /TU (Sign here) /Rect [140 150 340 200] /P 3 0 R'),
    look('q 1.5 w 2 7 m 6 3 l 12 12 l S Q'),
    '<< /Type /Annot /Subtype /Widget /Parent 8 0 R /TU (Your name) /F 4 /Rect [140 532 380 552] /P 4 0 R >>',
    '<< /Type /Annot /Subtype /Widget /Parent 8 0 R /TU (Your name) /F 4 /Rect [140 532 380 552] /P 3 0 R >>',
    ...more,
  ], { trailer });
}
