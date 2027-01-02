import type { Gadget } from '../../casa/gadget';
import type { ToolId } from '../tools';
import { convert, type ConvertNews } from './convert';
import { crop, type CropNews } from './crop';
import { cut, type CutNews } from './cut';
import { drawer, type DrawerNews } from './drawer';
import { hide, type HideNews } from './hide';
import { lock, type LockNews } from './lock';
import { metadata, type MetadataNews } from './metadata';
import { pages, type PagesNews } from './pages';
import { pdf, type PdfNews } from './pdf';
import { post, type PostNews } from './post';
import { qr, type QrNews } from './qr';
import { random, type RandomNews } from './random';
import { recorder, type RecorderNews } from './recorder';
import { scan, type ScanNews } from './scan';
import { sign, type SignNews } from './sign';
import { slim, type SlimNews } from './slim';
import { trunk, type TrunkNews } from './trunk';
import { xray, type XrayNews } from './xray';

/** What every tool can tell the thing it belongs to. */
export interface News {
  random: RandomNews;
  pdf: PdfNews;
  crop: CropNews;
  convert: ConvertNews;
  metadata: MetadataNews;
  hide: HideNews;
  xray: XrayNews;
  lock: LockNews;
  cut: CutNews;
  pages: PagesNews;
  qr: QrNews;
  sign: SignNews;
  slim: SlimNews;
  post: PostNews;
  trunk: TrunkNews;
  drawer: DrawerNews;
  recorder: RecorderNews;
  scan: ScanNews;
}

/** How to build the things themselves. */
export const things: { [K in ToolId]: () => Gadget<News[K]> } = { random, pdf, crop, convert, metadata, hide, xray, lock, cut, pages, qr, sign, slim, post, trunk, drawer, recorder, scan };
