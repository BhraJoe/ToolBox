import { PDFDocument, degrees } from 'pdf-lib';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = workerUrl;

export const PDF_MERGER = {
  MAX_FILE_SIZE: 50 * 1024 * 1024,
  MAX_FILES: 20,
  MAX_TOTAL_SIZE: 200 * 1024 * 1024,
} as const;

export const DEFAULT_OUTPUT_FILENAME = 'merged-document.pdf';

export interface ValidatedPdf {
  bytes: Uint8Array;
  pageCount: number;
}

export interface PageRangeResult {
  pages: number[];
  error: string | null;
}

export interface MergeSource {
  name: string;
  bytes: Uint8Array;
  pages: number[];
}

export interface MergeProgress {
  completed: number;
  total: number;
  message: string;
}

export interface MergeResult {
  bytes: Uint8Array;
  pageCount: number;
  size: number;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function sanitizeOutputFilename(input: string): string {
  const withoutExtension = input.trim().replace(/\.pdf$/i, '');
  const cleaned = withoutExtension
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || cleaned === '.' || cleaned === '..') return DEFAULT_OUTPUT_FILENAME;
  const withExtension = `${cleaned}.pdf`;
  return withExtension.length > 120 ? `${cleaned.slice(0, 116)}.pdf` : withExtension;
}

function describeLoadError(caught: unknown, fileName: string): string {
  const message = caught instanceof Error ? caught.message : String(caught);
  const lower = message.toLowerCase();
  if (lower.includes('encrypt') || lower.includes('password')) {
    return `"${fileName}" is password-protected or encrypted. Encrypted PDFs cannot be merged.`;
  }
  if (lower.includes('invalid') || lower.includes('parse') || lower.includes('header')) {
    return `"${fileName}" could not be parsed. The file may be corrupted.`;
  }
  return `"${fileName}" could not be read: ${message}`;
}

/** Validate and open a PDF entirely in memory. Throws a user-facing Error when invalid. */
export async function readPdfFile(file: File): Promise<ValidatedPdf> {
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.pdf')) {
    throw new Error(`"${file.name}" is not a PDF. Only .pdf files can be merged.`);
  }

  if (file.type && file.type !== 'application/pdf' && file.type !== 'application/x-pdf') {
    throw new Error(`"${file.name}" does not appear to be a PDF (reported type: ${file.type}).`);
  }

  if (file.size === 0) {
    throw new Error(`"${file.name}" is empty.`);
  }

  if (file.size > PDF_MERGER.MAX_FILE_SIZE) {
    throw new Error(
      `"${file.name}" is ${formatBytes(file.size)}, which exceeds the ${formatBytes(PDF_MERGER.MAX_FILE_SIZE)} per-file limit.`
    );
  }

  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    throw new Error(`"${file.name}" could not be read from disk.`);
  }

  if (bytes.byteLength === 0) {
    throw new Error(`"${file.name}" is empty.`);
  }

  // The PDF header must appear within the first 1024 bytes of a valid document.
  const header = new TextDecoder('latin1').decode(bytes.subarray(0, 1024));
  if (!header.includes('%PDF-')) {
    throw new Error(`"${file.name}" is not a valid PDF. It may be corrupted or renamed.`);
  }

  try {
    const document = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const pageCount = document.getPageCount();
    if (pageCount === 0) {
      throw new Error(`"${file.name}" contains no pages.`);
    }
    return { bytes, pageCount };
  } catch (caught) {
    if (caught instanceof Error && caught.message.includes('contains no pages')) throw caught;
    throw new Error(describeLoadError(caught, file.name));
  }
}

/**
 * Parse a page selection such as "all", "1", "1-3", "1,3,5" or "2-4,1".
 * Returns zero-based page indices in the order requested. Duplicate pages are
 * kept once (first occurrence) and ranges are not re-sorted.
 */
export function parsePageRange(input: string, pageCount: number): PageRangeResult {
  const value = input.trim();
  if (!value || /^all(\s+pages)?$/i.test(value)) {
    return { pages: Array.from({ length: pageCount }, (_, index) => index), error: null };
  }

  const parts = value.split(',');
  const pages: number[] = [];
  const seen = new Set<number>();

  for (const part of parts) {
    const token = part.trim();
    if (!token) {
      return { pages: [], error: 'Page selection contains an empty entry. Use formats like 1-3 or 1, 3, 5.' };
    }

    const rangeMatch = token.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < 1 || end > pageCount) {
        return { pages: [], error: `Page numbers must be between 1 and ${pageCount}.` };
      }
      if (start > end) {
        return { pages: [], error: `Range "${token}" is invalid: the start page must not exceed the end page.` };
      }
      for (let page = start; page <= end; page += 1) {
        if (!seen.has(page)) {
          seen.add(page);
          pages.push(page - 1);
        }
      }
      continue;
    }

    const singleMatch = token.match(/^(\d+)$/);
    if (singleMatch) {
      const page = Number(singleMatch[1]);
      if (page < 1 || page > pageCount) {
        return { pages: [], error: `Page numbers must be between 1 and ${pageCount}.` };
      }
      if (!seen.has(page)) {
        seen.add(page);
        pages.push(page - 1);
      }
      continue;
    }

    return {
      pages: [],
      error: `"${token}" is not a valid page selection. Use formats like 1, 1-3, 2-4,6.`,
    };
  }

  if (pages.length === 0) {
    return { pages: [], error: 'Select at least one page.' };
  }

  return { pages, error: null };
}

/** Open a copy of the stored bytes with pdf.js for rendering previews. */
export async function openPdfForPreview(bytes: Uint8Array): Promise<PDFDocumentProxy> {
  const document = await getDocument({ data: bytes.slice() }).promise;
  if (document.numPages === 0) {
    await document.cleanup();
    throw new Error('The PDF contains no pages.');
  }
  return document;
}

/** Render the first page of a PDF to a small data URL. Returns null when it cannot be rendered. */
export async function renderPdfThumbnail(bytes: Uint8Array, targetWidth = 180): Promise<string | null> {
  let document: PDFDocumentProxy | null = null;
  try {
    document = await openPdfForPreview(bytes);
    const page = await document.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(1, Math.max(0.1, targetWidth / base.width));
    const viewport = page.getViewport({ scale });
    const canvas = globalThis.document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const context = canvas.getContext('2d');
    if (!context) {
      await page.cleanup();
      return null;
    }
    await page.render({ canvas, canvasContext: context, viewport }).promise;
    const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    await page.cleanup();
    return dataUrl;
  } catch {
    return null;
  } finally {
    if (document) await document.cleanup();
  }
}

interface PageSize {
  width: number;
  height: number;
  rotation: number;
}

function getPageSize(document: PDFDocument, index: number): PageSize {
  const page = document.getPage(index);
  const { width, height } = page.getSize();
  return { width, height, rotation: ((page.getRotation().angle % 360) + 360) % 360 };
}

function displayedSize(size: PageSize): { width: number; height: number } {
  return size.rotation === 90 || size.rotation === 270
    ? { width: size.height, height: size.width }
    : { width: size.width, height: size.height };
}

/**
 * Merge PDFs locally. Page dimensions, orientation, rotation and order are
 * preserved. When `preservePageSizes` is false, every page is uniformly scaled
 * (never stretched) to fit the first selected page's size and centred.
 */
export async function mergePdfs(
  sources: MergeSource[],
  options: { preservePageSizes: boolean },
  onProgress?: (progress: MergeProgress) => void
): Promise<MergeResult> {
  if (sources.length === 0) throw new Error('Add at least one PDF to merge.');
  for (const source of sources) {
    if (source.pages.length === 0) throw new Error(`No pages are selected for "${source.name}".`);
  }

  const output = await PDFDocument.create();
  const sourceDocuments: PDFDocument[] = [];

  try {
    for (let index = 0; index < sources.length; index += 1) {
      const source = sources[index];
      onProgress?.({ completed: index, total: sources.length, message: `Reading ${source.name}…` });

      let document: PDFDocument;
      try {
        document = await PDFDocument.load(source.bytes, { ignoreEncryption: false });
      } catch (caught) {
        throw new Error(describeLoadError(caught, source.name));
      }

      if (source.pages.some((page) => page < 0 || page >= document.getPageCount())) {
        throw new Error(`The page selection for "${source.name}" is out of range.`);
      }
      sourceDocuments.push(document);
    }

    const normalizeTarget = !options.preservePageSizes
      ? displayedSize(getPageSize(sourceDocuments[0], sources[0].pages[0]))
      : null;

    let mergedPages = 0;

    for (let index = 0; index < sources.length; index += 1) {
      const source = sources[index];
      const sourceDocument = sourceDocuments[index];
      onProgress?.({
        completed: index,
        total: sources.length,
        message: `Merging ${source.name} (${source.pages.length} page${source.pages.length === 1 ? '' : 's'})…`,
      });

      try {
        if (normalizeTarget) {
          for (const pageIndex of source.pages) {
            const originalSize = getPageSize(sourceDocument, pageIndex);
            const visible = displayedSize(originalSize);
            const scale = Math.min(
              normalizeTarget.width / visible.width,
              normalizeTarget.height / visible.height
            );
            const drawWidth = originalSize.width * scale;
            const drawHeight = originalSize.height * scale;
            const boxWidth = visible.width * scale;
            const boxHeight = visible.height * scale;
            const boxX = (normalizeTarget.width - boxWidth) / 2;
            const boxY = (normalizeTarget.height - boxHeight) / 2;

            const [embedded] = await output.embedPdf(sourceDocument, [pageIndex]);
            const newPage = output.addPage([normalizeTarget.width, normalizeTarget.height]);

            let x = boxX;
            let y = boxY;
            if (originalSize.rotation === 90) {
              x = boxX + boxHeight;
              y = boxY;
            } else if (originalSize.rotation === 180) {
              x = boxX + boxWidth;
              y = boxY + boxHeight;
            } else if (originalSize.rotation === 270) {
              x = boxX;
              y = boxY + boxWidth;
            }

            newPage.drawPage(embedded, {
              x,
              y,
              width: drawWidth,
              height: drawHeight,
              rotate: degrees(originalSize.rotation),
            });
          }
        } else {
          const copied = await output.copyPages(sourceDocument, source.pages);
          for (const page of copied) output.addPage(page);
        }
      } catch (caught) {
        if (caught instanceof Error && caught.message.startsWith('"')) throw caught;
        const detail = caught instanceof Error ? caught.message : 'Unknown error';
        throw new Error(`Failed to merge "${source.name}": ${detail}`);
      }

      mergedPages += source.pages.length;
      onProgress?.({
        completed: index + 1,
        total: sources.length,
        message: `Merged ${mergedPages} page${mergedPages === 1 ? '' : 's'}…`,
      });

      // Yield so progress updates paint during long merges.
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    output.setProducer('ToolBox PDF Merger');
    output.setCreator('ToolBox PDF Merger');
    output.setCreationDate(new Date());
    output.setModificationDate(new Date());

    onProgress?.({ completed: sources.length, total: sources.length, message: 'Writing merged PDF…' });
    const bytes = await output.save({ useObjectStreams: true });
    return { bytes, pageCount: mergedPages, size: bytes.byteLength };
  } finally {
    // Drop source documents' in-memory structures promptly.
    sourceDocuments.length = 0;
  }
}
