declare module "pdf-parse-fork" {
  interface PDFOptions {
    pagerender?: (pageData: PDFPageProxy) => Promise<string>;
    max?: number;
    version?: string;
  }

  interface PDFResult {
    numpages: number;
    numrender: number;
    info: Record<string, unknown> | null;
    metadata: Record<string, unknown> | null;
    text: string;
    version: string;
  }

  // Minimal PDF.js page proxy type for the pagerender callback
  interface PDFPageProxy {
    getTextContent(options: {
      normalizeWhitespace?: boolean;
      disableCombineTextItems?: boolean;
    }): Promise<{
      items: Array<{ str: string; transform: number[] }>;
    }>;
  }

  function PDF(
    dataBuffer: Uint8Array | Buffer | ArrayBuffer,
    options?: PDFOptions,
  ): Promise<PDFResult>;

  export default PDF;
  export { PDFPageProxy };
}
