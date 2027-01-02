import ExifReader, { type ExpandedTags } from 'exifreader';
import { know, sections } from './notes';

/** Reads what a picture says about itself. This is a large file, so only send for it once there is a picture. */
export async function read(b: Uint8Array): Promise<ExpandedTags> {
  try {
    return await ExifReader.load(b.buffer as ArrayBuffer, { expanded: true, includeUnknown: true, async: true });
  } catch {
    // Some formats have no place for notes.
    return {} as ExpandedTags;
  }
}

/** Whether it says where it was taken: with numbers for a map, or with the name of a town. */
export async function placed(b: Uint8Array): Promise<boolean> {
  const tags = await read(b);
  return sections(tags, know(tags)).some((s) => s.name === 'Where');
}
