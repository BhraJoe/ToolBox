export type GrayscaleMode = 'standard' | 'average' | 'lightness' | 'black-white' | 'sepia';
export type GrayscaleExportFormat = 'png' | 'jpeg' | 'webp';

export interface GrayscaleOptions {
  mode: GrayscaleMode;
  intensity: number;
  brightness: number;
  contrast: number;
  threshold: number;
  sepiaIntensity: number;
  preserveTransparency: boolean;
}

export const DEFAULT_GRAYSCALE_OPTIONS: GrayscaleOptions = {
  mode: 'standard',
  intensity: 100,
  brightness: 0,
  contrast: 0,
  threshold: 128,
  sepiaIntensity: 100,
  preserveTransparency: true,
};

export const MAX_IMAGE_SIZE_BYTES = 30 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 40_000_000;
export const PREVIEW_MAX_DIMENSION = 1400;

export function isSupportedGrayscaleImage(file: File): boolean {
  return ['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
    || /\.(png|jpe?g|webp)$/i.test(file.name);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    unitIndex += 1;
    value /= 1024;
  }
  return `${value.toFixed(value >= 10 ? 1 : 2)} ${units[unitIndex]}`;
}

export function loadGrayscaleImage(file: File): Promise<{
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

export function createSourceCanvas(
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

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function applyGrayscaleToImageData(
  imageData: ImageData,
  options: GrayscaleOptions,
): void {
  const data = imageData.data;
  const intensity = Math.max(0, Math.min(100, options.intensity)) / 100;
  const threshold = Math.max(0, Math.min(255, options.threshold));
  const sepiaIntensity = Math.max(0, Math.min(100, options.sepiaIntensity)) / 100;
  const brightness = Math.max(-100, Math.min(100, options.brightness));
  const contrastPercent = Math.max(-100, Math.min(100, options.contrast));
  const contrastValue = contrastPercent * 2.55;
  const contrastFactor = (259 * (contrastValue + 255)) / (255 * (259 - contrastValue));

  for (let index = 0; index < data.length; index += 4) {
    if (!options.preserveTransparency && data[index + 3] === 0) continue;
    if (options.preserveTransparency && data[index + 3] === 0) continue;

    const red = data[index];
    const green = data[index + 1];
    const blue = data[index + 2];
    let targetRed = red;
    let targetGreen = green;
    let targetBlue = blue;

    if (intensity > 0) {
      let gray: number;
      switch (options.mode) {
        case 'average':
          gray = (red + green + blue) / 3;
          targetRed = targetGreen = targetBlue = gray;
          break;
        case 'lightness':
          gray = (Math.max(red, green, blue) + Math.min(red, green, blue)) / 2;
          targetRed = targetGreen = targetBlue = gray;
          break;
        case 'black-white':
          gray = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
          const bw = gray >= threshold ? 255 : 0;
          targetRed = targetGreen = targetBlue = bw;
          break;
        case 'sepia':
          gray = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
          const sepiaRed = gray * 1.15 + 14;
          const sepiaGreen = gray * 1.05 + 8;
          const sepiaBlue = gray * 0.82;
          targetRed = red + (sepiaRed - red) * sepiaIntensity;
          targetGreen = green + (sepiaGreen - green) * sepiaIntensity;
          targetBlue = blue + (sepiaBlue - blue) * sepiaIntensity;
          break;
        case 'standard':
        default:
          gray = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
          targetRed = targetGreen = targetBlue = gray;
          break;
      }

      if (options.mode !== 'sepia') {
        targetRed = red + (targetRed - red) * intensity;
        targetGreen = green + (targetGreen - green) * intensity;
        targetBlue = blue + (targetBlue - blue) * intensity;
      } else {
        targetRed = red + (targetRed - red) * intensity;
        targetGreen = green + (targetGreen - green) * intensity;
        targetBlue = blue + (targetBlue - blue) * intensity;
      }
    }

    targetRed = contrastFactor * (targetRed - 128) + 128 + brightness;
    targetGreen = contrastFactor * (targetGreen - 128) + 128 + brightness;
    targetBlue = contrastFactor * (targetBlue - 128) + 128 + brightness;

    data[index] = clampByte(targetRed);
    data[index + 1] = clampByte(targetGreen);
    data[index + 2] = clampByte(targetBlue);
  }
}

export function createGrayscaleCanvas(
  source: HTMLCanvasElement,
  options: GrayscaleOptions,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas is unavailable in this browser.');
  context.drawImage(source, 0, 0);
  const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
  applyGrayscaleToImageData(imageData, options);
  context.putImageData(imageData, 0, 0);
  return canvas;
}

export function createPreviewSourceCanvas(
  source: HTMLCanvasElement,
  maxDimension = PREVIEW_MAX_DIMENSION,
): HTMLCanvasElement {
  const scale = Math.min(1, maxDimension / Math.max(source.width, source.height));
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas processing is unavailable.');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);
  return canvas;
}

export function getSupportedGrayscaleExportFormats(): GrayscaleExportFormat[] {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  return (['png', 'jpeg', 'webp'] as GrayscaleExportFormat[]).filter((format) => {
    const mime = format === 'jpeg' ? 'image/jpeg' : `image/${format}`;
    try {
      return canvas.toDataURL(mime).startsWith(`data:${mime}`);
    } catch {
      return false;
    }
  });
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: GrayscaleExportFormat,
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
      if (!context) {
        reject(new Error('Canvas export is unavailable.'));
        return;
      }
      context.fillStyle = backgroundColor;
      context.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
      context.drawImage(canvas, 0, 0);
      exportCanvas.toBlob((blob) => {
        if (!blob) reject(new Error('The browser could not encode this image.'));
        else resolve(blob);
      }, mime, quality);
      return;
    }

    canvas.toBlob((blob) => {
      if (!blob) reject(new Error('The browser could not encode this image.'));
      else if (blob.type !== mime) reject(new Error(`${format.toUpperCase()} export is not supported by this browser.`));
      else resolve(blob);
    }, mime, format === 'png' ? undefined : quality);
  });
}

export function buildGrayscaleFilename(filename: string, format: GrayscaleExportFormat): string {
  const baseName = filename.replace(/\.[^.]+$/, '') || 'image';
  const extension = format === 'jpeg' ? 'jpg' : format;
  return `${baseName}-grayscale.${extension}`;
}
