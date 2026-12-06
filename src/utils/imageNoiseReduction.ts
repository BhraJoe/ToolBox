export type NoiseExportFormat = 'png' | 'jpeg' | 'webp';

export interface NoiseSettings {
  strength: number;
  detail: number;
  edge: number;
  color: number;
  luminance: number;
}

export const DEFAULT_NOISE_SETTINGS: NoiseSettings = {
  strength: 30,
  detail: 70,
  edge: 70,
  color: 30,
  luminance: 30,
};

export const NOISE_PRESETS: Record<string, NoiseSettings> = {
  Balanced: { strength: 30, detail: 70, edge: 70, color: 30, luminance: 30 },
  'Low Noise': { strength: 18, detail: 85, edge: 80, color: 20, luminance: 20 },
  'High Noise': { strength: 65, detail: 55, edge: 65, color: 55, luminance: 60 },
  Portrait: { strength: 38, detail: 80, edge: 72, color: 35, luminance: 32 },
  Landscape: { strength: 42, detail: 62, edge: 82, color: 28, luminance: 45 },
  'Night Photo': { strength: 58, detail: 58, edge: 68, color: 48, luminance: 55 },
  'Color Noise': { strength: 40, detail: 72, edge: 75, color: 80, luminance: 20 },
  'Luminance Noise': { strength: 40, detail: 72, edge: 75, color: 20, luminance: 80 },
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

export function isSupportedNoiseImage(file: File): boolean {
  return ['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
    || /\.(png|jpe?g|webp)$/i.test(file.name);
}

export function loadNoiseImage(file: File): Promise<{ image: HTMLImageElement; url: string; width: number; height: number }> {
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

export function createNoiseSourceCanvas(image: HTMLImageElement, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas processing is unavailable in this browser.');
  context.drawImage(image, 0, 0);
  return canvas;
}

export function createNoisePreviewCanvas(source: HTMLCanvasElement, maxDimension = PREVIEW_MAX_DIMENSION): HTMLCanvasElement {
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

function luminance(red: number, green: number, blue: number): number {
  return 0.299 * red + 0.587 * green + 0.114 * blue;
}

export function applyNoiseReduction(imageData: ImageData, settings: NoiseSettings): void {
  if (settings.strength <= 0) return;

  const { width, height, data } = imageData;
  const source = new Uint8ClampedArray(data);
  const luminances = new Float32Array(width * height);

  for (let index = 0; index < width * height; index += 1) {
    const pixel = index * 4;
    luminances[index] = luminance(source[pixel], source[pixel + 1], source[pixel + 2]);
  }

  const strength = settings.strength / 100;
  const detail = settings.detail / 100;
  const edge = settings.edge / 100;
  const colorStrength = settings.color / 100;
  const luminanceStrength = settings.luminance / 100;
  const luminanceSigma = 10 + 34 * strength * luminanceStrength;
  const colorSigma = 12 + 38 * strength * colorStrength;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const pixel = (y * width + x) * 4;
      if (source[pixel + 3] < 8) continue;

      let localMin = 255;
      let localMax = 0;
      for (let oy = -1; oy <= 1; oy += 1) {
        for (let ox = -1; ox <= 1; ox += 1) {
          const sx = Math.max(0, Math.min(width - 1, x + ox));
          const sy = Math.max(0, Math.min(height - 1, y + oy));
          const value = luminances[sy * width + sx];
          localMin = Math.min(localMin, value);
          localMax = Math.max(localMax, value);
        }
      }
      const localContrast = localMax - localMin;
      const edgeProtection = Math.min(1, localContrast / 45) * edge;
      const detailProtection = detail * Math.min(1, localContrast / 60) * 0.35;
      const overallBlend = strength * (1 - edgeProtection * 0.82) * (1 - detailProtection);

      if (overallBlend <= 0.0001) continue;

      const centerY = luminances[y * width + x];
      let luminanceWeightSum = 0;
      let colorWeightSum = 0;
      let filteredY = 0;
      let filteredRed = 0;
      let filteredGreen = 0;
      let filteredBlue = 0;

      for (let oy = -1; oy <= 1; oy += 1) {
        for (let ox = -1; ox <= 1; ox += 1) {
          const sx = Math.max(0, Math.min(width - 1, x + ox));
          const sy = Math.max(0, Math.min(height - 1, y + oy));
          const index = sy * width + sx;
          const sourceIndex = index * 4;
          if (source[sourceIndex + 3] < 8) continue;

          const spatial = ox === 0 && oy === 0 ? 1.2 : 1;
          const sampleY = luminances[index];
          const luminanceDifference = sampleY - centerY;
          const luminanceWeight = spatial * Math.exp(-(luminanceDifference * luminanceDifference) / (2 * luminanceSigma * luminanceSigma));
          filteredY += sampleY * luminanceWeight;
          luminanceWeightSum += luminanceWeight;

          const redDifference = source[sourceIndex] - source[pixel];
          const greenDifference = source[sourceIndex + 1] - source[pixel + 1];
          const blueDifference = source[sourceIndex + 2] - source[pixel + 2];
          const colorDifference = Math.sqrt(
            redDifference * redDifference
            + greenDifference * greenDifference
            + blueDifference * blueDifference,
          );
          const colorWeight = spatial * Math.exp(-(colorDifference * colorDifference) / (2 * colorSigma * colorSigma));
          filteredRed += source[sourceIndex] * colorWeight;
          filteredGreen += source[sourceIndex + 1] * colorWeight;
          filteredBlue += source[sourceIndex + 2] * colorWeight;
          colorWeightSum += colorWeight;
        }
      }

      const bilateralY = luminanceWeightSum > 0 ? filteredY / luminanceWeightSum : centerY;
      const bilateralRed = colorWeightSum > 0 ? filteredRed / colorWeightSum : source[pixel];
      const bilateralGreen = colorWeightSum > 0 ? filteredGreen / colorWeightSum : source[pixel + 1];
      const bilateralBlue = colorWeightSum > 0 ? filteredBlue / colorWeightSum : source[pixel + 2];

      const luminanceBlend = overallBlend * luminanceStrength;
      const colorBlend = overallBlend * colorStrength;
      const differenceY = bilateralY - centerY;
      const resultingY = centerY + differenceY * luminanceBlend;
      const adjustedRed = source[pixel] + (bilateralRed - source[pixel]) * colorBlend;
      const adjustedGreen = source[pixel + 1] + (bilateralGreen - source[pixel + 1]) * colorBlend;
      const adjustedBlue = source[pixel + 2] + (bilateralBlue - source[pixel + 2]) * colorBlend;
      const resultingLuminance = luminance(adjustedRed, adjustedGreen, adjustedBlue);
      const luminanceCorrection = resultingY - resultingLuminance;

      data[pixel] = clamp(adjustedRed + luminanceCorrection);
      data[pixel + 1] = clamp(adjustedGreen + luminanceCorrection);
      data[pixel + 2] = clamp(adjustedBlue + luminanceCorrection);
    }
  }
}

export function getSupportedNoiseExportFormats(): NoiseExportFormat[] {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  return (['png', 'jpeg', 'webp'] as NoiseExportFormat[]).filter((format) => {
    const mime = format === 'jpeg' ? 'image/jpeg' : `image/${format}`;
    try {
      return canvas.toDataURL(mime).startsWith(`data:${mime}`);
    } catch {
      return false;
    }
  });
}

export function noiseCanvasToBlob(
  canvas: HTMLCanvasElement,
  format: NoiseExportFormat,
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

export function buildNoiseFilename(filename: string, format: NoiseExportFormat): string {
  const baseName = filename.replace(/\.[^.]+$/, '') || 'image';
  const extension = format === 'jpeg' ? 'jpg' : format;
  return `${baseName}-denoised.${extension}`;
}
