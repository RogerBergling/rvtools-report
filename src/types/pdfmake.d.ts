declare module 'pdfmake/build/pdfmake' {
  interface PdfMakeDocument {
    getBlob(callback: (blob: Blob) => void, options?: unknown): void;
    download(filename?: string, callback?: () => void): void;
  }

  interface PdfMake {
    vfs: Record<string, string>;
    createPdf(definition: unknown, tableLayouts?: unknown, fonts?: unknown): PdfMakeDocument;
  }

  const pdfMake: PdfMake;
  export default pdfMake;
}

declare module 'pdfmake/build/vfs_fonts' {
  const vfs: Record<string, string>;
  export default vfs;
}
