declare module "pdf-parse-fork" {
  interface PDFParseOptions {
    data: Uint8Array | Buffer | ArrayBuffer;
    version?: string;
    max?: number;
  }

  interface PDFPageText {
    text: string;
    num: number;
  }

  interface PDFTextResult {
    total: number;
    pages: PDFPageText[];
  }

  interface ScreenshotOptions {
    partial?: number[];
    scale?: number;
    imageDataUrl?: boolean;
    imageBuffer?: boolean;
  }

  interface ScreenshotResult {
    pages: Array<{
      pageNumber: number;
      dataUrl?: string;
      imageBuffer?: Buffer;
    }>;
  }

  class PDFParse {
    constructor(options: PDFParseOptions);
    getText(options?: { pageJoiner?: string }): Promise<PDFTextResult>;
    getScreenshot(options: ScreenshotOptions): Promise<ScreenshotResult>;
    destroy(): Promise<void>;
  }

  export { PDFParse };
}