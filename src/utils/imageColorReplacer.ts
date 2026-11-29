export interface RgbColor {
  red: number;
  green: number;
  blue: number;
}

export interface ColorReplacementRule {
  id: string;
  source: RgbColor;
  replacement: RgbColor;
  tolerance: number;
  enabled: boolean;
  connected: boolean;
  startX?: number;
  startY?: number;
}

export const MAX_IMAGE_SIZE_BYTES = 30 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 40_000_000;
export type ReplacerExportFormat = 'png' | 'jpeg' | 'webp';

export function parseHexColor(value: string): RgbColor {
  const normalized = value.trim().replace(/^#/, '');
  const expanded = normalized.length === 3
    ? [...normalized].map((character) => `${character}${character}`).join('')
    : normalized;
  if (!/^[0-9a-f]{6}$/i.test(expanded)) {
    throw new Error('Enter a valid 3- or 6-digit HEX color.');
  }
  return {
    red: Number.parseInt(expanded.slice(0, 2), 16),
    green: Number.parseInt(expanded.slice(2, 4), 16),
    blue: Number.parseInt(expanded.slice(4, 6), 16),
  };
}

export function rgbToHex(color: RgbColor): string {
  return `#${[color.red, color.green, color.blue]
    .map((channel) => Math.round(channel).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

export function rgbToHsl(color: RgbColor): { hue: number; saturation: number; lightness: number } {
  const r = color.red / 255;
  const g = color.green / 255;
  const b = color.blue / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let hue = 0;
  if (delta !== 0) {
    if (max === r) hue = ((g - b) / delta) % 6;
    else if (max === g) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }
  const lightness = (max + min) / 2;
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
  return { hue, saturation, lightness };
}

export function formatRgb(color: RgbColor): string {
  return `rgb(${color.red}, ${color.green}, ${color.blue})`;
}

export function formatHsl(color: RgbColor): string {
  const hsl = rgbToHsl(color);
  return `hsl(${Math.round(hsl.hue)}, ${Math.round(hsl.saturation * 100)}%, ${Math.round(hsl.lightness * 100)}%)`;
}

export function isSupportedImageFile(file: File): boolean {
  return ['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
    || /\.(png|jpe?g|webp)$/i.test(file.name);
}

export function loadImageFile(file: File): Promise<{ image: HTMLImageElement; url: string; width: number; height: number }> {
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

function rgbToLab(color: RgbColor): [number, number, number] {
  let r = color.red / 255;
  let g = color.green / 255;
  let b = color.blue / 255;
  r = r > 0.04045 ? ((r + 0.055) / 1.055) ** 2.4 : r / 12.92;
  g = g > 0.04045 ? ((g + 0.055) / 1.055) ** 2.4 : g / 12.92;
  b = b > 0.04045 ? ((b + 0.055) / 1.055) ** 2.4 : b / 12.92;

  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = r * 0.2126 + g * 0.7152 + b * 0.0722;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const transform = (value: number) => value > 0.008856 ? value ** (1 / 3) : 7.787 * value + 16 / 116;
  const fx = transform(x);
  const fy = transform(y);
  const fz = transform(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function colorDistance(source: RgbColor, target: RgbColor): number {
  const a = rgbToLab(source);
  const b = rgbToLab(target);
  return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
}

export function applyReplacementRules(
  sourceCanvas: HTMLCanvasElement,
  rules: ColorReplacementRule[],
  opacity: number,
): HTMLCanvasElement {
  const output = document.createElement('canvas');
  output.width = sourceCanvas.width;
  output.height = sourceCanvas.height;
  const outputContext = output.getContext('2d', { willReadFrequently: true });
  const sourceContext = sourceCanvas.getContext('2d', { willReadFrequently: true });
  if (!outputContext || !sourceContext) return output;

  outputContext.drawImage(sourceCanvas, 0, 0);
  const outputImage = outputContext.getImageData(0, 0, output.width, output.height);
  const sourceImage = sourceContext.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);

  for (const rule of rules) {
    if (!rule.enabled) continue;
    const threshold = rule.tolerance;
    const visited = rule.connected ? new Uint8Array(output.width * output.height) : null;

    if (rule.connected) {
      const startX = Math.max(0, Math.min(output.width - 1, rule.startX ?? 0));
      const startY = Math.max(0, Math.min(output.height - 1, rule.startY ?? 0));
      const stack: number[] = [startY * output.width + startX];
      while (stack.length > 0) {
        const index = stack.pop();
        if (index === undefined || visited![index]) continue;
        visited![index] = 1;
        const pixel = index * 4;
        if (sourceImage.data[pixel + 3] === 0) continue;
        const target = { red: sourceImage.data[pixel], green: sourceImage.data[pixel + 1], blue: sourceImage.data[pixel + 2] };
        if (colorDistance(rule.source, target) > threshold) continue;

        replacePixel(outputImage.data, pixel, rule.replacement, opacity);
        const x = index % output.width;
        const y = Math.floor(index / output.width);
        if (x > 0) stack.push(index - 1);
        if (x + 1 < output.width) stack.push(index + 1);
        if (y > 0) stack.push(index - output.width);
        if (y + 1 < output.height) stack.push(index + output.width);
      }
    } else {
      for (let pixel = 0; pixel < sourceImage.data.length; pixel += 4) {
        if (sourceImage.data[pixel + 3] === 0) continue;
        const target = { red: sourceImage.data[pixel], green: sourceImage.data[pixel + 1], blue: sourceImage.data[pixel + 2] };
        if (colorDistance(rule.source, target) <= threshold) {
          replacePixel(outputImage.data, pixel, rule.replacement, opacity);
        }
      }
    }
  }

  outputContext.putImageData(outputImage, 0, 0);
  return output;
}

function replacePixel(data: Uint8ClampedArray, pixel: number, replacement: RgbColor, opacity: number) {
  if (data[pixel + 3] === 0) return;
  const blend = opacity / 100;
  data[pixel] = Math.round(data[pixel] * (1 - blend) + replacement.red * blend);
  data[pixel + 1] = Math.round(data[pixel + 1] * (1 - blend) + replacement.green * blend);
  data[pixel + 2] = Math.round(data[pixel + 2] * (1 - blend) + replacement.blue * blend);
}

export function getSupportedExportFormats(): ReplacerExportFormat[] {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  return (['png', 'jpeg', 'webp'] as ReplacerExportFormat[]).filter((format) => {
    const mime = format === 'jpeg' ? 'image/jpeg' : `image/${format}`;
    try { return canvas.toDataURL(mime).startsWith(`data:${mime}`); } catch { return false; }
  });
}

export function canvasToBlob(canvas: HTMLCanvasElement, format: ReplacerExportFormat, quality: number): Promise<Blob> {
  const mime = format === 'jpeg' ? 'image/jpeg' : `image/${format}`;
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error('The browser could not encode this image.'));
      else if (format !== 'png' && blob.type !== mime) reject(new Error(`${format.toUpperCase()} export is not supported by this browser.`));
      else resolve(blob);
    }, mime, format === 'png' ? undefined : quality);
  });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
