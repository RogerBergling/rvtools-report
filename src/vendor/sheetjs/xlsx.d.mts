export interface WorkSheet {
  [cell: string]: unknown;
}

export interface WorkBook {
  SheetNames: string[];
  Sheets: Record<string, WorkSheet>;
  Props?: Record<string, unknown>;
}

export interface Sheet2JsonOptions {
  header?: number | string[];
  raw?: boolean;
  defval?: unknown;
  blankrows?: boolean;
}

export const utils: {
  sheet_to_json<T = unknown>(sheet: WorkSheet, options?: Sheet2JsonOptions): T[];
  book_new(): WorkBook;
  json_to_sheet<T>(data: T[], options?: Record<string, unknown>): WorkSheet;
  aoa_to_sheet(data: unknown[][], options?: Record<string, unknown>): WorkSheet;
  book_append_sheet(workbook: WorkBook, worksheet: WorkSheet, name?: string): void;
};

export function read(
  data: ArrayBuffer | Uint8Array | string,
  options?: Record<string, unknown>,
): WorkBook;

export function write(
  workbook: WorkBook,
  options?: Record<string, unknown>,
): ArrayBuffer | Uint8Array | string;

export const version: string;

declare const XLSX: {
  read: typeof read;
  write: typeof write;
  utils: typeof utils;
  version: string;
};

export default XLSX;
