import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { parsePageRange, formatBytes, sanitizeOutputFilename as sanitizeFilename } from './pdfMerger';

GlobalWorkerOptions.workerSrc = workerUrl;

export { formatBytes, sanitizeFilename, parsePageRange };

export const DEFAULT_PREFIX = 'document';
export const PDF_SPLITTER = {
  MAX_FILE_SIZE: 50 * 1024 * 1024,
} as const;

export type SplitMethod = 'extract-selected' | 'split-all' | 'split-ranges' | 'split-groups';

export const SplitMethods = {
  EXTRACT_SELECTED: 'extract-selected',
  SPLIT_ALL: 'split-all',
  SPLIT_RANGES: 'split-ranges',
  SPLIT_GROUPS: 'split-groups',
};

export interface SplitOptions {
  method: SplitMethod;
  selectedPageIndices: number[];
  pageRangeStrings?: string[];
  pagesPerGroup?: number;
  outputPrefix?: string;
}

export interface SplitOutput {
  filename: string;
  pageCount: number;
  size: number;
  pageRangeDesc: string;
}

export interface SplitResult {
  outputs: SplitOutput[];
  totalPages: number;
  sourcePageCount: number;
}

export async function splitPdf(
  bytes: Uint8Array,
  options: SplitOptions
): Promise<{ outputs: SplitOutput[]; zipBlob: Blob }> {
  const sourceDoc = await PDFDocument.load(bytes);
  const pageCount = sourceDoc.getPageCount();

  let pageSelections: number[][] = [];
  let descriptions: string[] = [];

  switch (options.method) {
    case SplitMethods.EXTRACT_SELECTED: {
      const selected = options.selectedPageIndices;
      if (selected.length === 0) throw new Error('No pages selected for extraction.');
      const seen = new Set<number>();
      const deduped: number[] = [];
      for (const idx of selected) {
        if (!seen.has(idx)) {
          seen.add(idx);
          deduped.push(idx);
        }
      }
      if (deduped.length === 0) throw new Error('No valid pages selected for extraction.');
      pageSelections = [deduped];
      descriptions = [`Pages ${deduped.map((i) => i + 1).join(', ')}`];
      break;
    }
    case SplitMethods.SPLIT_ALL: {
      for (let i = 0; i < pageCount; i++) pageSelections.push([i]);
      descriptions = Array.from({ length: pageCount }, (_, i) => `Page ${i + 1}`);
      break;
    }
    case SplitMethods.SPLIT_RANGES: {
      if (!options.pageRangeStrings || options.pageRangeStrings.length === 0) {
        throw new Error('Page range strings are required for the split-ranges method.');
      }
      for (const rangeStr of options.pageRangeStrings) {
        const parsed = parsePageRange(rangeStr, pageCount);
        if (parsed.error) throw new Error(`Invalid page range "${rangeStr}": ${parsed.error}`);
        const alreadySeen = new Set<number>();
        const uniquePages: number[] = [];
        for (const p of parsed.pages) {
          if (!alreadySeen.has(p)) {
            alreadySeen.add(p);
            uniquePages.push(p);
          }
        }
        pageSelections.push(uniquePages);
        descriptions.push(rangeStr);
      }
      break;
    }
    case SplitMethods.SPLIT_GROUPS: {
      const pagesPerGroup = Math.max(1, options.pagesPerGroup ?? 1);
      const numGroups = Math.ceil(pageCount / pagesPerGroup);
      for (let g = 0; g < numGroups; g++) {
        const start = g * pagesPerGroup;
        const end = Math.min(start + pagesPerGroup, pageCount);
        const groupPages = Array.from({ length: end - start }, (_, i) => start + i);
        pageSelections.push(groupPages);
        descriptions.push(`${start + 1}-${end} (${groupPages.length} pages)`);
      }
      break;
    }
    default:
      throw new Error(`Unknown split method: ${String(options.method)}`);
  }

  const outputs: SplitOutput[] = [];
  const zip = new JSZip();

  for (let i = 0; i < pageSelections.length; i++) {
    const indices = pageSelections[i];
    const outputDoc = await PDFDocument.create();
    for (const idx of indices) {
      const [copiedPage] = await outputDoc.copyPages(sourceDoc, [idx]);
      outputDoc.addPage(copiedPage);
    }
    const outputBytes = await outputDoc.save();
    const groupDesc = descriptions[i];
    const prefix = options.outputPrefix ? sanitizeFilename(options.outputPrefix) : DEFAULT_PREFIX;
    const safeName = sanitizeFilename(prefix);
    const outputName = `${safeName}-${groupDesc}.pdf`;
    outputs.push({
      filename: outputName,
      pageCount: indices.length,
      size: outputBytes.byteLength,
      pageRangeDesc: groupDesc,
    });
    zip.file(outputName, outputBytes);
  }

  const zipBytes = await zip.generateAsync({ type: 'uint8array' });
  const zipBlob = new Blob([zipBytes as unknown as BlobPart], { type: 'application/zip' });

  return { outputs, zipBlob };
}

export interface PdfValidationResult {
  valid: boolean;
  error?: string;
  pageCount?: number;
  fileSize?: number;
}

export async function validatePdfFile(file: File): Promise<PdfValidationResult> {
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.pdf')) {
    return { valid: false, error: `"${file.name}" is not a PDF file. Only .pdf files are allowed.` };
  }
  if (file.size === 0) {
    return { valid: false, error: `'${file.name}' is empty.` };
  }
  if (file.size > PDF_SPLITTER.MAX_FILE_SIZE) {
    return {
      valid: false,
      error: `File size exceeds the 50 MB limit. Current size: ${formatBytes(file.size)}`,
    };
  }

  const arrayBuffer = await file.arrayBuffer();
  const uint8 = new Uint8Array(arrayBuffer);
  const pdfSignature =
    String.fromCharCode(uint8[0], uint8[1], uint8[2], uint8[3]) === '%PDF'
      ? '%PDF'
      : '';
  if (pdfSignature !== '%PDF') {
    return { valid: false, error: `'${file.name}' does not appear to be a valid PDF (missing PDF signature).` };
  }

  let pageCount = 0;
  try {
    const doc = await PDFDocument.load(arrayBuffer);
    pageCount = doc.getPageCount();
    if (pageCount === 0) {
      return { valid: false, error: `'${file.name}' contains no pages.` };
    }
  } catch (caught: unknown) {
    const message = caught instanceof Error ? caught.message : String(caught);
    const lower = message.toLowerCase();
    if (lower.includes('encrypt') || lower.includes('password')) {
      return { valid: false, error: `'${file.name}' is password-protected or encrypted. Encrypted PDFs cannot be processed.` };
    }
    if (lower.includes('invalid') || lower.includes('parse') || lower.includes('header')) {
      return { valid: false, error: `'${file.name}' could not be parsed. The file may be corrupted.` };
    }
    return { valid: false, error: `'${file.name}' could not be read: ${message}` };
  }

  return { valid: true, pageCount, fileSize: file.size };
}

export async function renderPdfPageThumbnail(
  bytes: Uint8Array,
  pageNumber: number,
  targetWidth = 160
): Promise<string | null> {
  try {
    const doc: PDFDocumentProxy = await getDocument({ data: bytes.slice() }).promise;
    try {
      const page = await doc.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const scale = Math.min(1, Math.max(0.1, targetWidth / viewport.width));
      const scaledViewport = page.getViewport({ scale });
      const canvas = globalThis.document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(scaledViewport.width));
      canvas.height = Math.max(1, Math.floor(scaledViewport.height));
      const context = canvas.getContext('2d');
      if (!context) return null;
      await page.render({ canvas, canvasContext: context, viewport: scaledViewport }).promise;
      return canvas.toDataURL('image/jpeg', 0.8);
    } finally {
      await doc.cleanup();
    }
  } catch {
    return null;
  }
}