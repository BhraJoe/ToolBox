import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

export type EditType = 'text' | 'highlight' | 'drawing' | 'shape' | 'image';
export type ShapeKind = 'rectangle' | 'circle' | 'line' | 'arrow';
export type TextAlign = 'left' | 'center' | 'right';

export interface Point {
  x: number;
  y: number;
}

interface BaseEdit {
  id: string;
  pageIndex: number;
}

export interface TextEdit extends BaseEdit {
  type: 'text';
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fontSize: number;
  color: string;
  font: 'Helvetica' | 'Times' | 'Courier';
  align: TextAlign;
}

export interface HighlightEdit extends BaseEdit {
  type: 'highlight';
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  opacity: number;
}

export interface DrawingEdit extends BaseEdit {
  type: 'drawing';
  points: Point[];
  color: string;
  width: number;
}

export interface ShapeEdit extends BaseEdit {
  type: 'shape';
  kind: ShapeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  strokeColor: string;
  fillColor: string;
  fill: boolean;
  strokeWidth: number;
}

export interface ImageEdit extends BaseEdit {
  type: 'image';
  x: number;
  y: number;
  width: number;
  height: number;
  dataUrl: string;
  mimeType: 'image/png' | 'image/jpeg';
}

export type PdfEdit = TextEdit | HighlightEdit | DrawingEdit | ShapeEdit | ImageEdit;

export interface PageRotation {
  [originalIndex: number]: number;
}

export interface EditorSnapshot {
  edits: PdfEdit[];
  pageOrder: number[];
  rotations: PageRotation;
}

export const MAX_PDF_SIZE = 50 * 1024 * 1024;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function cloneSnapshot(snapshot: EditorSnapshot): EditorSnapshot {
  return {
    edits: snapshot.edits.map((edit) => {
      if (edit.type === 'drawing') return { ...edit, points: edit.points.map((point) => ({ ...point })) };
      return { ...edit };
    }),
    pageOrder: [...snapshot.pageOrder],
    rotations: { ...snapshot.rotations },
  };
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const normalized = hex.replace('#', '');
  const value = normalized.length === 3
    ? normalized.split('').map((char) => char + char).join('')
    : normalized;
  return {
    r: parseInt(value.slice(0, 2), 16) / 255,
    g: parseInt(value.slice(2, 4), 16) / 255,
    b: parseInt(value.slice(4, 6), 16) / 255,
  };
}

function pdfColor(hex: string) {
  const { r, g, b } = hexToRgb(hex);
  return rgb(r, g, b);
}

function displayToPdfPoint(
  nx: number,
  ny: number,
  baseWidth: number,
  baseHeight: number,
  rotation: number
): Point {
  const displayedWidth = rotation === 90 || rotation === 270 ? baseHeight : baseWidth;
  const displayedHeight = rotation === 90 || rotation === 270 ? baseWidth : baseHeight;
  const cx = nx * displayedWidth;
  const cy = ny * displayedHeight;

  if (rotation === 90) return { x: cy, y: cx };
  if (rotation === 180) return { x: baseWidth - cx, y: cy };
  if (rotation === 270) return { x: baseWidth - cy, y: baseHeight - cx };
  return { x: cx, y: baseHeight - cy };
}

export async function exportEditedPdf(
  sourceBytes: ArrayBuffer,
  pageOrder: number[],
  rotations: PageRotation,
  edits: PdfEdit[]
): Promise<Uint8Array> {
  const source = await PDFDocument.load(sourceBytes);
  const output = await PDFDocument.create();
  const copiedPages: PDFPage[] = [];

  for (const originalIndex of pageOrder) {
    const [copied] = await output.copyPages(source, [originalIndex]);
    const rotation = rotations[originalIndex] ?? 0;
    copied.setRotation({ type: 'degrees', angle: rotation } as never);
    output.addPage(copied);
    copiedPages.push(copied);
  }

  for (let outputIndex = 0; outputIndex < copiedPages.length; outputIndex++) {
    const page = copiedPages[outputIndex];
    const originalIndex = pageOrder[outputIndex];
    const rotation = rotations[originalIndex] ?? 0;
    const { width: baseWidth, height: baseHeight } = source.getPage(originalIndex).getSize();
    const pageEdits = edits.filter((edit) => edit.pageIndex === originalIndex);
    const fonts: Partial<Record<TextEdit['font'], PDFFont>> = {};

    for (const edit of pageEdits) {
      if (edit.type === 'text') {
        let font = fonts[edit.font];
        if (!font) {
          font = await output.embedFont(
            edit.font === 'Times'
              ? StandardFonts.TimesRoman
              : edit.font === 'Courier'
                ? StandardFonts.Courier
                : StandardFonts.Helvetica
          );
          fonts[edit.font] = font;
        }
        const topLeft = displayToPdfPoint(edit.x, edit.y, baseWidth, baseHeight, rotation);
        const boxWidth = edit.width * (rotation === 90 || rotation === 270 ? baseHeight : baseWidth);
        const textWidth = font.widthOfTextAtSize(edit.text, edit.fontSize);
        const xOffset = edit.align === 'center' ? (boxWidth - textWidth) / 2 : edit.align === 'right' ? boxWidth - textWidth : 0;
        page.drawText(edit.text, {
          x: topLeft.x + xOffset,
          y: topLeft.y - edit.fontSize,
          size: edit.fontSize,
          font,
          color: pdfColor(edit.color),
        });
      } else if (edit.type === 'highlight') {
        const p1 = displayToPdfPoint(edit.x, edit.y, baseWidth, baseHeight, rotation);
        const p2 = displayToPdfPoint(edit.x + edit.width, edit.y + edit.height, baseWidth, baseHeight, rotation);
        page.drawRectangle({
          x: Math.min(p1.x, p2.x),
          y: Math.min(p1.y, p2.y),
          width: Math.abs(p2.x - p1.x),
          height: Math.abs(p2.y - p1.y),
          color: pdfColor(edit.color),
          opacity: edit.opacity,
        });
      } else if (edit.type === 'drawing') {
        for (let i = 1; i < edit.points.length; i++) {
          const a = displayToPdfPoint(edit.points[i - 1].x, edit.points[i - 1].y, baseWidth, baseHeight, rotation);
          const b = displayToPdfPoint(edit.points[i].x, edit.points[i].y, baseWidth, baseHeight, rotation);
          page.drawLine({
            start: { x: a.x, y: a.y },
            end: { x: b.x, y: b.y },
            thickness: edit.width,
            color: pdfColor(edit.color),
          });
        }
      } else if (edit.type === 'shape') {
        const p1 = displayToPdfPoint(edit.x, edit.y, baseWidth, baseHeight, rotation);
        const p2 = displayToPdfPoint(edit.x + edit.width, edit.y + edit.height, baseWidth, baseHeight, rotation);

        if (edit.kind === 'rectangle') {
          page.drawRectangle({
            x: Math.min(p1.x, p2.x),
            y: Math.min(p1.y, p2.y),
            width: Math.abs(p2.x - p1.x),
            height: Math.abs(p2.y - p1.y),
            borderWidth: edit.strokeWidth,
            borderColor: pdfColor(edit.strokeColor),
            color: edit.fill ? pdfColor(edit.fillColor) : undefined,
            opacity: edit.fill ? 1 : undefined,
          });
        } else if (edit.kind === 'circle') {
          page.drawEllipse({
            x: (p1.x + p2.x) / 2,
            y: (p1.y + p2.y) / 2,
            xScale: Math.abs(p2.x - p1.x) / 2,
            yScale: Math.abs(p2.y - p1.y) / 2,
            borderWidth: edit.strokeWidth,
            borderColor: pdfColor(edit.strokeColor),
            color: edit.fill ? pdfColor(edit.fillColor) : undefined,
          });
        } else {
          page.drawLine({
            start: { x: p1.x, y: p1.y },
            end: { x: p2.x, y: p2.y },
            thickness: edit.strokeWidth,
            color: pdfColor(edit.strokeColor),
          });
          if (edit.kind === 'arrow') {
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const length = Math.sqrt(dx * dx + dy * dy);
            if (length > 0) {
              const size = Math.max(6, edit.strokeWidth * 4);
              const ux = dx / length;
              const uy = dy / length;
              const px = -uy;
              const py = ux;
              const a = { x: p2.x - ux * size + px * size * 0.55, y: p2.y - uy * size + py * size * 0.55 };
              const b = { x: p2.x - ux * size - px * size * 0.55, y: p2.y - uy * size - py * size * 0.55 };
              const path = `M ${p2.x} ${p2.y} L ${a.x} ${a.y} L ${b.x} ${b.y} Z`;
              page.drawSvgPath(path, { color: pdfColor(edit.strokeColor) });
            }
          }
        }
      } else if (edit.type === 'image') {
        const bytes = await fetch(edit.dataUrl).then((response) => response.arrayBuffer());
        const image = edit.mimeType === 'image/png'
          ? await output.embedPng(bytes)
          : await output.embedJpg(bytes);
        const displayWidth = rotation === 90 || rotation === 270 ? baseHeight : baseWidth;
        const displayHeight = rotation === 90 || rotation === 270 ? baseWidth : baseHeight;
        const p1 = displayToPdfPoint(edit.x, edit.y, baseWidth, baseHeight, rotation);
        const p2 = displayToPdfPoint(edit.x + edit.width, edit.y + edit.height, baseWidth, baseHeight, rotation);
        page.drawImage(image, {
          x: Math.min(p1.x, p2.x),
          y: Math.min(p1.y, p2.y),
          width: edit.width * displayWidth,
          height: edit.height * displayHeight,
        });
      }
    }
  }

  return output.save();
}
