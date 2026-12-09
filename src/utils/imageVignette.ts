export type VignetteBlendMode = 'normal' | 'multiply' | 'soft-light';
export type VignetteExportFormat = 'png' | 'jpeg' | 'webp';

export interface VignetteSettings {
  intensity: number;
  radius: number;
  feathering: number;
  roundness: number;
  centerX: number;
  centerY: number;
  highlightsProtection: number;
  color: string;
  blendMode: VignetteBlendMode;
}

export const DEFAULT_VIGNETTE_SETTINGS: VignetteSettings = {
  intensity: 0,
  radius: 50,
  feathering: 50,
  roundness: 0,
  centerX: 50,
  centerY: 50,
  highlightsProtection: 0,
  color: '#000000',
  blendMode: 'normal',
};

export const VIGNETTE_PRESETS: Record<string, VignetteSettings> = {
  Original: { ...DEFAULT_VIGNETTE_SETTINGS },
  'Subtle Dark': { ...DEFAULT_VIGNETTE_SETTINGS, intensity: 25, radius: 55, feathering: 65 },
  'Classic Vignette': { ...DEFAULT_VIGNETTE_SETTINGS, intensity: 55, radius: 48, feathering: 55 },
  'Strong Dark': { ...DEFAULT_VIGNETTE_SETTINGS, intensity: 82, radius: 38, feathering: 45 },
  'Soft Portrait': { ...DEFAULT_VIGNETTE_SETTINGS, intensity: 38, radius: 68, feathering: 82, roundness: 20 },
  Cinematic: { ...DEFAULT_VIGNETTE_SETTINGS, intensity: 68, radius: 42, feathering: 35, roundness: 55, color: '#101820' },
  'Bright Edges': { ...DEFAULT_VIGNETTE_SETTINGS, intensity: -55, radius: 50, feathering: 58, color: '#ffffff' },
  Circular: { ...DEFAULT_VIGNETTE_SETTINGS, intensity: 48, radius: 52, feathering: 58, roundness: -100 },
  'Wide Frame': { ...DEFAULT_VIGNETTE_SETTINGS, intensity: 42, radius: 72, feathering: 40, roundness: 80 },
  Vintage: { ...DEFAULT_VIGNETTE_SETTINGS, intensity: 48, radius: 46, feathering: 72, roundness: 15, color: '#6b4f2a', highlightsProtection: 15 },
};

export const PREVIEW_MAX_DIMENSION = 1400;
export const MAX_IMAGE_SIZE_BYTES = 30 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 40_000_000;

export function isSupportedVignetteImage(file: File): boolean {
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

export function loadVignetteImage(file: File): Promise<{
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

export function createVignetteSourceCanvas(image: HTMLImageElement, width: number, height: number): HTMLCanvasElement {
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

export function createVignettePreviewCanvas(source: HTMLCanvasElement, maxDimension = PREVIEW_MAX_DIMENSION): HTMLCanvasElement {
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
  return Math.max(0, Math.min(255, value));
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  if (edge1 <= edge0) return value < edge0 ? 0 : 1;
  const normalized = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return normalized * normalized * (3 - 2 * normalized);
}

function parseHexColor(hex: string): [number, number, number] {
  const clean = /^#([0-9a-f]{6})$/i.test(hex) ? hex.slice(1) : '000000';
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function softLightChannel(source: number, target: number): number {
  const s = source / 255;
  const t = target / 255;
  const result = t <= 0.5
    ? s - (1 - 2 * t) * s * (1 - s)
    : s + (2 * t - 1) * (s > 0.25 ? Math.sqrt(s) - s : ((16 * s - 12) * s + 4) * s);
  return result * 255;
}

export function applyVignetteEffect(imageData: ImageData, settings: VignetteSettings): void {
  if (settings.intensity === 0) return;

  const { width, height, data } = imageData;
  const centerX = (settings.centerX / 100) * width;
  const centerY = (settings.centerY / 100) * height;
  const innerRadius = 0.18 + (Math.max(0, Math.min(100, settings.radius)) / 100) * 0.82;
  const feather = 0.02 + (Math.max(0, Math.min(100, settings.feathering)) / 100) * 0.68;
  const roundness = Math.max(-100, Math.min(100, settings.roundness));
  const roundnessMix = (roundness + 100) / 200;
  const intensity = Math.max(-100, Math.min(100, settings.intensity)) / 100;
  const protection = Math.max(0, Math.min(100, settings.highlightsProtection)) / 100;
  const custom = parseHexColor(settings.color);
  const target: [number, number, number] = intensity < 0
    ? [
        Math.round(custom[0] * 0.35 + 255 * 0.65),
        Math.round(custom[1] * 0.35 + 255 * 0.65),
        Math.round(custom[2] * 0.35 + 255 * 0.65),
      ]
    : custom;
  const alphaStrength = Math.abs(intensity);

  for (let y = 0; y < height; y += 1) {
    const dy = (y - centerY) / (height * 0.5);
    for (let x = 0; x < width; x += 1) {
      const dx = (x - centerX) / (width * 0.5);
      const ellipticalDistance = Math.sqrt(dx * dx + dy * dy);
      const rectangularDistance = Math.max(Math.abs(dx), Math.abs(dy));
      const distance = ellipticalDistance + (rectangularDistance - ellipticalDistance) * roundnessMix;

      const mask = smoothstep(innerRadius - feather * 0.5, innerRadius + feather * 0.5, distance);
      if (mask <= 0) continue;

      const index = (y * width + x) * 4;
      if (data[index + 3] === 0) continue;
      const red = data[index];
      const green = data[index + 1];
      const blue = data[index + 2];
      const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      const highlightProtection = 1 - protection * Math.pow(luminance / 255, 2);
      const alpha = mask * alphaStrength * highlightProtection;

      if (settings.blendMode === 'multiply') {
        if (intensity > 0) {
          data[index] = clamp(red * ((255 - target[0] * alpha) / 255));
          data[index + 1] = clamp(green * ((255 - target[1] * alpha) / 255));
          data[index + 2] = clamp(blue * ((255 - target[2] * alpha) / 255));
        } else {
          data[index] = clamp(red + (255 - red) * (target[0] / 255) * alpha);
          data[index + 1] = clamp(green + (255 - green) * (target[1] / 255) * alpha);
          data[index + 2] = clamp(blue + (255 - blue) * (target[2] / 255) * alpha);
        }
      } else if (settings.blendMode === 'soft-light') {
        data[index] = clamp(red * (1 - alpha) + softLightChannel(red, target[0]) * alpha);
        data[index + 1] = clamp(green * (1 - alpha) + softLightChannel(green, target[1]) * alpha);
        data[index + 2] = clamp(blue * (1 - alpha) + softLightChannel(blue, target[2]) * alpha);
      } else {
        data[index] = clamp(red * (1 - alpha) + target[0] * alpha);
        data[index + 1] = clamp(green * (1 - alpha) + target[1] * alpha);
        data[index + 2] = clamp(blue * (1 - alpha) + target[2] * alpha);
      }
    }
  }
}

export function getSupportedVignetteExportFormats(): VignetteExportFormat[] {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  return (['png', 'jpeg', 'webp'] as VignetteExportFormat[]).filter((format) => {
    const mime = format === 'jpeg' ? 'image/jpeg' : `image/${format}`;
    try {
      return canvas.toDataURL(mime).startsWith(`data:${mime}`);
    } catch {
      return false;
    }
  });
}

export function vignetteCanvasToBlob(
  canvas: HTMLCanvasElement,
  format: VignetteExportFormat,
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

export function buildVignetteFilename(filename: string, format: VignetteExportFormat): string {
  const baseName = filename.replace(/\.[^.]+$/, '') || 'image';
  const extension = format === 'jpeg' ? 'jpg' : format;
  return `${baseName}-vignette.${extension}`;
}
