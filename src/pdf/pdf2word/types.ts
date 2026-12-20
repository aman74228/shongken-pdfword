// What the reader takes out of a PDF, page by page. Coordinates are in points,
// measured from the top-left corner of the page (y grows downwards).

export interface RawItem {
  s: string;
  x: number;
  /** Baseline. */
  y: number;
  w: number;
  size: number;
  font: string;
  bold: boolean;
  italic: boolean;
  /** Six-digit hex colour, no #. */
  color: string;
  link?: string;
  /** Font ascent and line height, as a share of the size (from the font). */
  asc?: number;
  lh?: number;
  /** Order in the PDF's own text stream. */
  i?: number;
}

export interface RawImage {
  x: number; y: number; w: number; h: number;
  data: ArrayBuffer;
  type: 'png' | 'jpg';
}

/** A ruled line: horizontal (y1 === y2) or vertical (x1 === x2). */
export interface RawSeg { x1: number; y1: number; x2: number; y2: number }

/** A filled box, used for table cell shading. */
export interface RawFill { x: number; y: number; w: number; h: number; color: string }

export interface RawPage {
  w: number;
  h: number;
  items: RawItem[];
  images: RawImage[];
  segs: RawSeg[];
  fills: RawFill[];
}

export interface RawDoc {
  pages: RawPage[];
  title?: string;
}

/** Things the reader noticed that may not come through, in plain words. */
export type NoteKey = 'columns' | 'scanned-pages' | 'unreadable' | 'forms' | 'rotated' | 'vector' | 'background' | 'joined-script';
