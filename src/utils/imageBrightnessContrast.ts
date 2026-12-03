export type AdjustmentExportFormat = 'png' | 'jpeg' | 'webp';

export interface ImageAdjustments {
  brightness: number;
  contrast: number;
  exposure: number;
  highlights: number;
  shadows: number;
  gamma: number;
  saturation: number;
  temperature: number;
  tint: number;
}

export const DEFAULT_ADJUSTMENTS: ImageAdjustments = {
  brightness: 0,
  contrast: 0,
  exposure: 0,
  highlights: 0,
  shadows: 0,
  gamma: 0,
  saturation: 0,
  temperature: 0,
  tint: 0,
};

export const PREVIEW_MAX_DIMENSION = 1400;
export const MAX_IMAGE_SIZE_BYTES = 30 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 40_000_000;

export const ADJUSTMENT_PRESETS: Record<string, ImageAdjustments> = {
  Original: { ...DEFAULT_ADJUSTMENTS },
  Bright: { ...DEFAULT_ADJUSTMENTS, brightness: 18, exposure: 12, shadows: 12 },
  Dark: { ...DEFAULT_ADJUSTMENTS, brightness: -18, exposure: -12, highlights: -8 },
  'High Contrast': { ...DEFAULT_ADJUSTMENTS, contrast: 55, highlights: 12, shadows: -10 },
  'Soft Contrast': { ...DEFAULT_ADJUSTMENTS, contrast: -30, highlights: -8, shadows: 8 },
  Warm: { ...DEFAULT_ADJUSTMENTS, temperature: 35, tint: 4, brightness: 4 },
  Cool: { ...DEFAULT_ADJUSTMENTS, temperature: -35, tint: -3, contrast: 5 },
  Vibrant: { ...DEFAULT_ADJUSTMENTS, saturation: 42, contrast: 18, highlights: 8 },
  Muted: { ...DEFAULT_ADJUSTMENTS, saturation: -38, contrast: -12, gamma: 5 },
};

export function isSupportedAdjustmentImage(file: File): boolean {
  return ['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
    || /\.(png|jpe?g|webp)$/i.test(file.name);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 10 ? 1 : 2)} ${units[unitIndex]}`;
}

export function loadAdjustmentImage(file: File): Promise<{
  image: HTMLImageElement;
  url: string;
  width: number;
  height: number;
}> {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.decoding = 'async';
  return new Promise((resolve, reject) => {
    image.onload = () => resolve({
      image,
      url,
      width: image.naturalWidth || image.width,
      height: image.naturalHeight || image.height,
    });
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('The image could not be decoded.'));
    };
    image.src = url;
  });
}

export function createAdjustmentSourceCanvas(image: HTMLImageElement, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas processing is unavailable in this browser.');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, width, height);
  return canvas;
}

export function createAdjustmentPreviewCanvas(source: HTMLCanvasElement, maxDimension = PREVIEW_MAX_DIMENSION): HTMLCanvasElement {
  const scale = Math.min(1, maxDimension / Math.max(source.width, source.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas processing is unavailable.');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function clamp(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function applyImageAdjustments(imageData: ImageData, adjustments: ImageAdjustments): void {
  const data = imageData.data;
  const brightness = Math.max(-100, Math.min(100, adjustments.brightness)) * 2.55;
  const exposure = Math.pow(2, Math.max(-100, Math.min(100, adjustments.exposure)) / 100);
  const contrastValue = Math.max(-100, Math.min(100, adjustments.contrast));
  const contrastFactor = contrastValue >= 0
    ? (259 * (2.55 * contrastValue + 255)) / (255 * (259 - 2.55 * contrastValue))
    : (259 * (255 - 1.275 * -contrastValue)) / (255 * (259 - (255 - 1.275 * -contrastValue)));
  const highlightAmount = Math.max(-100, Math.min(100, adjustments.highlights)) * 0.9;
  const shadowAmount = Math.max(-100, Math.min(100, adjustments.shadows)) * 0.9;
  const gammaExponent = 1 / (1 + Math.max(-50, Math.min(100, adjustments.gamma)) / 100);
  const saturation = 1 + Math.max(-100, Math.min(100, adjustments.saturation)) / 100;
  const temperature = Math.max(-100, Math.min(100, adjustments.temperature)) * 0.55;
  const tint = Math.max(-100, Math.min(100, adjustments.tint)) * 0.55;

  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] === 0) continue;
    let red = data[index] * exposure + brightness;
    let green = data[index + 1] * exposure + brightness;
    let blue = data[index + 2] * exposure + brightness;

    let luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    const highlightMask = Math.pow(Math.max(0, Math.min(1, (luminance - 96) / 159)), 1.35);
    const shadowMask = Math.pow(1 - Math.max(0, Math.min(1, luminance / 160)), 1.35);
    red += highlightAmount * highlightMask + shadowAmount * shadowMask;
    green += highlightAmount * highlightMask + shadowAmount * shadowMask;
    blue += highlightAmount * highlightMask + shadowAmount * shadowMask;

    red = contrastFactor * (red - 128) + 128;
    green = contrastFactor * (green - 128) + 128;
    blue = contrastFactor * (blue - 128) + 128;

    red = 255 * Math.pow(Math.max(0, Math.min(1, red / 255)), gammaExponent);
    green = 255 * Math.pow(Math.max(0, Math.min(1, green / 255)), gammaExponent);
    blue = 255 * Math.pow(Math.max(0, Math.min(1, blue / 255)), gammaExponent);

    luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    red = luminance + (red - luminance) * saturation;
    green = luminance + (green - luminance) * saturation;
    blue = luminance + (blue - luminance) * saturation;

    red += temperature;
    blue -= temperature;
    green += tint;

    data[index] = clamp(red);
    data[index + 1] = clamp(green);
    data[index + 2] = clamp(blue);
  }
}

export function getSupportedAdjustmentExportFormats(): AdjustmentExportFormat[] {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  return (['png', 'jpeg', 'webp'] as AdjustmentExportFormat[]).filter((format) => {
    const mime = format === 'jpeg' ? 'image/jpeg' : `image/${format}`;
    try {
      return canvas.toDataURL(mime).startsWith(`data:${mime}`);
    } catch {
      return false;
    }
  });
}

export function adjustmentCanvasToBlob(
  canvas: HTMLCanvasElement,
  format: AdjustmentExportFormat,
  quality: number,
  backgroundColor = '#ffffff',
): Promise<Blob> {
  const mime = format === 'jpeg' ? 'image/jpeg' : `image/${format}`;
  return new Promise((resolve, reject) => {
    if (format === 'jpeg') {
      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = canvas.width;
      exportCanvas.height = canvas.height;
      const context = exportCanvas.getContext('2d');
      if (!context) return reject(new Error('Canvas export is unavailable.'));
      context.fillStyle = backgroundColor;
      context.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
      context.drawImage(canvas, 0, 0);
      exportCanvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('The browser could not encode this image.')), mime, quality);
      return;
    }
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error('The browser could not encode this image.'));
      else if (blob.type !== mime) reject(new Error(`${format.toUpperCase()} export is not supported by this browser.`));
      else resolve(blob);
    }, mime, format === 'png' ? undefined : quality);
  });
}

export function buildAdjustedFilename(filename: string, format: AdjustmentExportFormat): string {
  const baseName = filename.replace(/\.[^.]+$/, '') || 'image';
  const extension = format === 'jpeg' ? 'jpg' : format;
  return `${baseName}-adjusted.${extension}`;
}
