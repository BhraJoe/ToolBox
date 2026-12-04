export type SaturationExportFormat = 'png' | 'jpeg' | 'webp';

export interface SaturationAdjustments {
  saturation: number;
  vibrance: number;
  brightness: number;
  contrast: number;
  temperature: number;
  tint: number;
}

export const DEFAULT_SATURATION_ADJUSTMENTS: SaturationAdjustments = {
  saturation: 0,
  vibrance: 0,
  brightness: 0,
  contrast: 0,
  temperature: 0,
  tint: 0,
};

export const SATURATION_PRESETS: Record<string, SaturationAdjustments> = {
  Original: { ...DEFAULT_SATURATION_ADJUSTMENTS },
  Grayscale: { ...DEFAULT_SATURATION_ADJUSTMENTS, saturation: -100 },
  'Slightly Muted': { ...DEFAULT_SATURATION_ADJUSTMENTS, saturation: -18, vibrance: -8 },
  Muted: { ...DEFAULT_SATURATION_ADJUSTMENTS, saturation: -45, vibrance: -15, contrast: -8 },
  Natural: { ...DEFAULT_SATURATION_ADJUSTMENTS, saturation: 8, vibrance: 12 },
  Vibrant: { ...DEFAULT_SATURATION_ADJUSTMENTS, saturation: 28, vibrance: 24, contrast: 8 },
  'Extra Vibrant': { ...DEFAULT_SATURATION_ADJUSTMENTS, saturation: 52, vibrance: 38, contrast: 16 },
  Cinematic: { ...DEFAULT_SATURATION_ADJUSTMENTS, saturation: -12, vibrance: 18, contrast: 24, tint: 4 },
  Warm: { ...DEFAULT_SATURATION_ADJUSTMENTS, saturation: 8, temperature: 30, tint: 4 },
  Cool: { ...DEFAULT_SATURATION_ADJUSTMENTS, saturation: 5, temperature: -30, tint: -4 },
};

export const MAX_IMAGE_SIZE_BYTES = 30 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 40_000_000;
export const PREVIEW_MAX_DIMENSION = 1400;

export function isSupportedSaturationImage(file: File): boolean {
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

export function loadSaturationImage(file: File): Promise<{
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

export function createSaturationSourceCanvas(
  image: HTMLImageElement,
  width: number,
  height: number,
): HTMLCanvasElement {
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

export function createSaturationPreviewCanvas(
  source: HTMLCanvasElement,
  maxDimension = PREVIEW_MAX_DIMENSION,
): HTMLCanvasElement {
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

function rgbToHsl(red: number, green: number, blue: number): [number, number, number] {
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  if (max === min) return [0, 0, lightness];

  const delta = max - min;
  const saturation = lightness > 0.5
    ? delta / (2 - max - min)
    : delta / (max + min);
  let hue = 0;
  if (max === r) hue = ((g - b) / delta + (g < b ? 6 : 0)) / 6;
  else if (max === g) hue = ((b - r) / delta + 2) / 6;
  else hue = ((r - g) / delta + 4) / 6;
  return [hue, saturation, lightness];
}

function hueToRgb(p: number, q: number, t: number): number {
  let value = t;
  if (value < 0) value += 1;
  if (value > 1) value -= 1;
  if (value < 1 / 6) return p + (q - p) * 6 * value;
  if (value < 1 / 2) return q;
  if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
  return p;
}

function hslToRgb(hue: number, saturation: number, lightness: number): [number, number, number] {
  if (saturation === 0) {
    const gray = lightness * 255;
    return [gray, gray, gray];
  }
  const q = lightness < 0.5
    ? lightness * (1 + saturation)
    : lightness + saturation - lightness * saturation;
  const p = 2 * lightness - q;
  return [
    hueToRgb(p, q, hue + 1 / 3) * 255,
    hueToRgb(p, q, hue) * 255,
    hueToRgb(p, q, hue - 1 / 3) * 255,
  ];
}

export function applySaturationAdjustments(
  imageData: ImageData,
  adjustments: SaturationAdjustments,
): void {
  const data = imageData.data;
  const saturation = Math.max(-100, Math.min(100, adjustments.saturation));
  const vibrance = Math.max(-100, Math.min(100, adjustments.vibrance));
  const brightness = Math.max(-100, Math.min(100, adjustments.brightness)) * 0.55;
  const contrastValue = Math.max(-100, Math.min(100, adjustments.contrast));
  const contrastFactor = (259 * (contrastValue * 2.55 + 255))
    / (255 * (259 - contrastValue * 2.55));
  const temperature = Math.max(-100, Math.min(100, adjustments.temperature)) * 0.55;
  const tint = Math.max(-100, Math.min(100, adjustments.tint)) * 0.55;

  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] === 0) continue;

    const [hue, sat, lightness] = rgbToHsl(data[index], data[index + 1], data[index + 2]);

    let newSat = saturation >= 0
      ? sat + (1 - sat) * (saturation / 100)
      : sat * (1 + saturation / 100);

    if (vibrance >= 0) {
      newSat = newSat + (1 - newSat) * (1 - sat) * (vibrance / 100);
    } else {
      newSat *= 1 + (vibrance / 100) * (1 - sat);
    }

    newSat = Math.max(0, Math.min(1, newSat));
    let [red, green, blue] = hslToRgb(hue, newSat, lightness);

    red = contrastFactor * (red - 128) + 128 + brightness;
    green = contrastFactor * (green - 128) + 128 + brightness;
    blue = contrastFactor * (blue - 128) + 128 + brightness;

    red += temperature;
    blue -= temperature;
    green += tint;

    data[index] = clamp(red);
    data[index + 1] = clamp(green);
    data[index + 2] = clamp(blue);
  }
}

export function getSupportedSaturationExportFormats(): SaturationExportFormat[] {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  return (['png', 'jpeg', 'webp'] as SaturationExportFormat[]).filter((format) => {
    const mime = format === 'jpeg' ? 'image/jpeg' : `image/${format}`;
    try {
      return canvas.toDataURL(mime).startsWith(`data:${mime}`);
    } catch {
      return false;
    }
  });
}

export function saturationCanvasToBlob(
  canvas: HTMLCanvasElement,
  format: SaturationExportFormat,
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

export function buildSaturationFilename(filename: string, format: SaturationExportFormat): string {
  const baseName = filename.replace(/\.[^.]+$/, '') || 'image';
  const extension = format === 'jpeg' ? 'jpg' : format;
  return `${baseName}-saturation-adjusted.${extension}`;
}
