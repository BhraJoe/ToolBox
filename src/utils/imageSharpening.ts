export type SharpenExportFormat = 'png' | 'jpeg' | 'webp';

export interface SharpenSettings {
  amount: number;
  radius: number;
  threshold: number;
  detail: number;
}

export const DEFAULT_SHARPEN_SETTINGS: SharpenSettings = {
  amount: 50,
  radius: 1,
  threshold: 0,
  detail: 0,
};

export const SHARPEN_PRESETS: Record<string, SharpenSettings> = {
  Original: { amount: 0, radius: 1, threshold: 0, detail: 0 },
  'Subtle Sharpen': { amount: 25, radius: 1, threshold: 8, detail: 10 },
  'Natural Sharpen': { amount: 45, radius: 1, threshold: 6, detail: 15 },
  'Standard Sharpen': { amount: 70, radius: 1, threshold: 4, detail: 20 },
  'Strong Sharpen': { amount: 110, radius: 2, threshold: 2, detail: 35 },
  'Portrait Sharpen': { amount: 40, radius: 1, threshold: 12, detail: 5 },
  'Landscape Sharpen': { amount: 75, radius: 2, threshold: 3, detail: 35 },
  'Text Clarity': { amount: 90, radius: 1, threshold: 8, detail: 40 },
  'Fine Details': { amount: 60, radius: 2, threshold: 10, detail: 60 },
};

export const MAX_IMAGE_SIZE_BYTES = 30 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 40_000_000;
export const PREVIEW_MAX_DIMENSION = 1400;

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

export function isSupportedSharpenImage(file: File): boolean {
  return ['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
    || /\.(png|jpe?g|webp)$/i.test(file.name);
}

export function loadSharpenImage(file: File): Promise<{ image: HTMLImageElement; url: string; width: number; height: number }> {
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

export function createSharpenSourceCanvas(image: HTMLImageElement, width: number, height: number): HTMLCanvasElement {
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

export function createSharpenPreviewCanvas(source: HTMLCanvasElement, maxDimension = PREVIEW_MAX_DIMENSION): HTMLCanvasElement {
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

function gaussianWeights(radius: number): number[] {
  const extent = Math.max(1, Math.ceil(radius * 3));
  const sigma = Math.max(0.5, radius);
  const weights = new Array<number>(extent * 2 + 1);
  let sum = 0;
  for (let offset = -extent; offset <= extent; offset += 1) {
    const weight = Math.exp(-(offset * offset) / (2 * sigma * sigma));
    weights[offset + extent] = weight;
    sum += weight;
  }
  for (let index = 0; index < weights.length; index += 1) weights[index] /= sum;
  return weights;
}

export function applySharpening(
  imageData: ImageData,
  settings: SharpenSettings,
  radiusScale = 1,
): void {
  const amount = Math.max(0, Math.min(200, settings.amount));
  if (amount === 0) return;

  const { width, height, data } = imageData;
  const radius = Math.max(0.35, settings.radius * radiusScale);
  const weights = gaussianWeights(radius);
  const extent = (weights.length - 1) / 2;
  const source = new Uint8ClampedArray(data);
  const horizontal = new Float32Array(width * height * 3);
  const blurred = new Float32Array(width * height * 3);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let red = 0;
      let green = 0;
      let blue = 0;
      for (let offset = -extent; offset <= extent; offset += 1) {
        const sampleX = Math.max(0, Math.min(width - 1, x + offset));
        const sourceIndex = (y * width + sampleX) * 4;
        const alpha = source[sourceIndex + 3];
        const weight = weights[offset + extent];
        if (alpha >= 8) {
          red += source[sourceIndex] * weight;
          green += source[sourceIndex + 1] * weight;
          blue += source[sourceIndex + 2] * weight;
        } else {
          red += 0;
          green += 0;
          blue += 0;
        }
      }
      const index = (y * width + x) * 3;
      horizontal[index] = red;
      horizontal[index + 1] = green;
      horizontal[index + 2] = blue;
    }
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let red = 0;
      let green = 0;
      let blue = 0;
      for (let offset = -extent; offset <= extent; offset += 1) {
        const sampleY = Math.max(0, Math.min(height - 1, y + offset));
        const sourceIndex = (sampleY * width + x) * 3;
        const weight = weights[offset + extent];
        red += horizontal[sourceIndex] * weight;
        green += horizontal[sourceIndex + 1] * weight;
        blue += horizontal[sourceIndex + 2] * weight;
      }
      const index = (y * width + x) * 3;
      blurred[index] = red;
      blurred[index + 1] = green;
      blurred[index + 2] = blue;
    }
  }

  const threshold = Math.max(0, Math.min(100, settings.threshold)) * 2.55;
  const strength = amount / 100;
  const detailStrength = Math.max(0, Math.min(100, settings.detail)) / 100;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const pixel = (y * width + x) * 4;
      const alpha = source[pixel + 3];
      if (alpha < 8) continue;

      const blurIndex = (y * width + x) * 3;
      const differences = [
        source[pixel] - blurred[blurIndex],
        source[pixel + 1] - blurred[blurIndex + 1],
        source[pixel + 2] - blurred[blurIndex + 2],
      ];
      const maxDifference = Math.max(Math.abs(differences[0]), Math.abs(differences[1]), Math.abs(differences[2]));
      if (maxDifference <= threshold) continue;

      const thresholdScale = maxDifference > threshold
        ? Math.min(1, (maxDifference - threshold) / Math.max(1, 255 - threshold))
        : 0;
      const detailBoost = detailStrength * (0.35 + Math.abs(maxDifference) / 255);

      data[pixel] = clamp(source[pixel] + differences[0] * strength * (1 + detailBoost) * thresholdScale);
      data[pixel + 1] = clamp(source[pixel + 1] + differences[1] * strength * (1 + detailBoost) * thresholdScale);
      data[pixel + 2] = clamp(source[pixel + 2] + differences[2] * strength * (1 + detailBoost) * thresholdScale);
    }
  }
}

export function getSupportedSharpenExportFormats(): SharpenExportFormat[] {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  return (['png', 'jpeg', 'webp'] as SharpenExportFormat[]).filter((format) => {
    const mime = format === 'jpeg' ? 'image/jpeg' : `image/${format}`;
    try {
      return canvas.toDataURL(mime).startsWith(`data:${mime}`);
    } catch {
      return false;
    }
  });
}

export function sharpenCanvasToBlob(
  canvas: HTMLCanvasElement,
  format: SharpenExportFormat,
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

export function buildSharpenFilename(filename: string, format: SharpenExportFormat): string {
  const baseName = filename.replace(/\.[^.]+$/, '') || 'image';
  const extension = format === 'jpeg' ? 'jpg' : format;
  return `${baseName}-sharpened.${extension}`;
}
