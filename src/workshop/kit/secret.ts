import { armor, Decrypter, Encrypter } from 'age-encryption';
import { Plainly } from '../../lib/plainly';
import { WRONG } from './wrong';

/*
 * Files get locked in the age format (age-encryption.org). It is open, small and well looked after, and there
 * are programs for it on every system. So nobody ever depends on this page to open their own files again.
 */

/** The same letters can be written in two ways, depending on the keyboard. */
const same = (password: string) => password.normalize('NFC');

type Bytes = Uint8Array<ArrayBuffer>;
function counted(blob: Blob, report?: (share: number) => void): ReadableStream<Bytes> {
  let done = 0;
  return blob.stream().pipeThrough(new TransformStream<Bytes, Bytes>({
    transform(chunk, on) {
      done += chunk.length;
      report?.(done / blob.size);
      on.enqueue(chunk);
    },
  }));
}

/** `work` says how hard it is to try a password: one more is twice as hard. 18 takes about a second. */
export async function lock(blob: Blob, password: string, report?: (share: number) => void, work = 18): Promise<Blob> {
  const e = new Encrypter();
  e.setPassphrase(same(password));
  e.setScryptWorkFactor(work);
  return new Response((await e.encrypt(counted(blob, report))) as ReadableStream<Bytes>).blob();
}

export async function unlock(blob: Blob, password: string, report?: (share: number) => void): Promise<Blob> {
  let head = await blob.slice(0, 600).text();
  // Some are written in letters, to be sent as a message.
  if (head.startsWith('-----BEGIN AGE')) {
    try {
      blob = new Blob([armor.decode(await blob.text()) as Bytes]);
    } catch {
      throw new Plainly('This locked file is damaged. Maybe some of it is missing.');
    }
    head = await blob.slice(0, 600).text();
  }
  if (!head.includes('\n-> scrypt ')) throw new Plainly('This one was locked with a key, not with a password. I can only do passwords.');
  const d = new Decrypter();
  d.addPassphrase(same(password));
  let out;
  try {
    out = await d.decrypt(counted(blob, report));
  } catch (e) {
    if (/no identity matched/.test(String(e))) throw new Plainly(WRONG);
    console.error(e);
    throw new Plainly('This locked file is damaged.');
  }
  try {
    return await new Response(out as ReadableStream<Bytes>).blob();
  } catch (e) {
    console.error(e);
    // Every piece of it is sealed. One wrong bit is enough to notice.
    throw new Plainly('The password is right, but the file is damaged, or not finished downloading.');
  }
}
