import type { Gadget } from '../../casa/gadget';
import type { ToolId } from '../tools';
import { bitcoin, type TickerNews } from './bitcoin';
import { convert, type ConvertNews } from './convert';
import { crop, type CropNews } from './crop';
import { cycles, type CyclesNews } from './cycles';
import { gold, type GoldNews } from './gold';
import { hide, type HideNews } from './hide';
import { lock, type LockNews } from './lock';
import { metadata, type MetadataNews } from './metadata';
import { pdf, type PdfNews } from './pdf';
import { random, type RandomNews } from './random';
import { xray, type XrayNews } from './xray';

/** What every tool can tell the thing it belongs to. */
export interface News {
  gold: GoldNews;
  bitcoin: TickerNews;
  cycles: CyclesNews;
  random: RandomNews;
  pdf: PdfNews;
  crop: CropNews;
  convert: ConvertNews;
  metadata: MetadataNews;
  hide: HideNews;
  xray: XrayNews;
  lock: LockNews;
}

/** How to build the things themselves. */
export const things: { [K in ToolId]: () => Gadget<News[K]> } = { gold, bitcoin, cycles, random, pdf, crop, convert, metadata, hide, xray, lock };
