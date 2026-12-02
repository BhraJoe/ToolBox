export type InversionMode = 'full' | 'red' | 'green' | 'blue' | 'grayscale' | 'selective';
export type ExportFormat = 'png' | 'jpeg' | 'webp';
export type ApplyScope = 'whole' | 'selected';
export type SelectionTool = 'brush' | 'eraser' | 'rectangle';

export interface RgbChannelSelection {
  red: boolean;
  green: boolean;
  blue: boolean;
}

export interface InversionOptions {
  mode: InversionMode;
  /** 0 = original image, 100 = full selected inversion. */
  strength: number;
  channels: RgbChannelSelection;
  /** -100 to 100, applied after inversion. */
  brightness: number;
  /** -100 to 100, applied after inversion. */
  contrast: number;
}

export const DEFAULT_CHANNELS: RgbChannelSelection = { red: true, green: true, blue: true };
export const PREVIEW_MAX_DIMENSION = 1400;

export const INVERSION_MODE_LABELS: Record<InversionMode, string> = {
  full: 'Full Color Inversion',
  red: 'Red Channel Inversion',
  green: 'Green Channel Inversion',
  blue: 'Blue Channel Inversion',
  grayscale: 'Grayscale Negative',
  selective: 'Selective Color Inversion',
};

export const INVERSION_MODE_DESCRIPTIONS: Record<InversionMode, string> = {
  full: 'Inverts the red, green and blue channels of every pixel.',
  red: 'Inverts only the red channel, shifting cyan into red tones.',
  green: 'Inverts only the green channel, shifting magenta into green tones.',
  blue: 'Inverts only the blue channel, shifting yellow into blue tones.',
  grayscale: 'Converts the image to grayscale, then inverts its brightness.',
  selective: 'Inverts only the channels you enable below.',
};

export function resolveInvertedChannels(
  mode: InversionMode,
  channels: RgbChannelSelection,
): RgbChannelSelection {
  if (mode === 'full') return { red: true, green: true, blue: true };
  if (mode === 'red') return { red: true, green: false, blue: false };
  if (mode === 'green') return { red: false, green: true, blue: false };
  if (mode === 'blue') return { red: false, green: false, blue: true };
  if (mode === 'selective') return channels;
  return { red: false, green: false, blue: false };
}

export function describeInversion(mode: InversionMode, channels: RgbChannelSelection): string {
  if (mode !== 'selective') return INVERSION_MODE_LABELS[mode];
  const resolved = resolveInvertedChannels(mode, channels);
  const names = [
    resolved.red ? 'Red' : null,
    resolved.green ? 'Green' : null,
    resolved.blue ? 'Blue' : null,
  ].filter((name): name is string => name !== null);
  return names.length > 0 ? `Selective · ${names.join(' + ')}` : 'Selective · no channels';
}

function clampByte(value: number): number {
  if (value <= 0) return 0;
  if (value >= 255) return 255;
  return Math.round(value);
}

/**
 * Inverts pixels in place. The alpha channel is never modified, so image
 * transparency is preserved even for fully or partially transparent pixels.
 * When `maskData` is supplied (RGBA data at the same size), the processed
 * result is blended with the original pixel by the mask's alpha coverage.
 */
export function applyInversionToImageData(
  imageData: ImageData,
  options: InversionOptions,
  maskData?: Uint8ClampedArray | null,
): void {
  const data = imageData.data;
  const strength = Math.min(1, Math.max(0, options.strength / 100));
  const brightness = Math.min(100, Math.max(-100, options.brightness));
  const contrastPercent = Math.min(100, Math.max(-100, options.contrast));
  const contrastValue = contrastPercent * 2.55;
  const contrastFactor = (259 * (contrastValue + 255)) / (255 * (259 - contrastValue));
  const needsToneAdjustment = contrastFactor !== 1 || brightness !== 0;

  const grayscale = options.mode === 'grayscale';
  const inverted = resolveInvertedChannels(options.mode, options.channels);
  const invertRed = inverted.red;
  const invertGreen = inverted.green;
  const invertBlue = inverted.blue;
  const invertAny = invertRed || invertGreen || invertBlue;
  const hasMask = Boolean(maskData);

  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] === 0) continue;

    const originalRed = data[index];
    const originalGreen = data[index + 1];
    const originalBlue = data[index + 2];
    let red = originalRed;
    let green = originalGreen;
    let blue = originalBlue;

    if (grayscale) {
      // Rec. 601 luminance, then invert the brightness and blend by strength.
      const luminance = 0.299 * originalRed + 0.587 * originalGreen + 0.114 * originalBlue;
      const negative = 255 - luminance;
      red = originalRed + (negative - originalRed) * strength;
      green = originalGreen + (negative - originalGreen) * strength;
      blue = originalBlue + (negative - originalBlue) * strength;
    } else if (strength > 0 && invertAny) {
      if (invertRed) red = originalRed + (255 - 2 * originalRed) * strength;
      if (invertGreen) green = originalGreen + (255 - 2 * originalGreen) * strength;
      if (invertBlue) blue = originalBlue + (255 - 2 * originalBlue) * strength;
    }

    if (needsToneAdjustment) {
      red = contrastFactor * (red - 128) + 128 + brightness;
      green = contrastFactor * (green - 128) + 128 + brightness;
      blue = contrastFactor * (blue - 128) + 128 + brightness;
    }

    if (hasMask) {
      const coverage = maskData![index + 3] / 255;
      if (coverage <= 0) continue;
      if (coverage < 1) {
        red = originalRed + (red - originalRed) * coverage;
        green = originalGreen + (green - originalGreen) * coverage;
        blue = originalBlue + (blue - originalBlue) * coverage;
      }
    }

    data[index] = clampByte(red);
    data[index + 1] = clampByte(green);
    data[index + 2] = clampByte(blue);
  }
}

export function createInvertedCanvas(
  source: HTMLCanvasElement,
  options: InversionOptions,
  mask?: HTMLCanvasElement | null,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas is unavailable in this browser.');
  context.drawImage(source, 0, 0);

  const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
  let maskData: Uint8ClampedArray | null = null;
  if (mask) {
    const maskContext = mask.getContext('2d', { willReadFrequently: true });
    if (!maskContext) throw new Error('Canvas is unavailable in this browser.');
    maskData = maskContext.getImageData(0, 0, canvas.width, canvas.height).data;
  }

  applyInversionToImageData(imageData, options, maskData);
  context.putImageData(imageData, 0, 0);
  return canvas;
}

export function createScaledCanvas(source: HTMLCanvasElement, maxDimension: number): HTMLCanvasElement {
  const scale = Math.min(1, maxDimension / Math.max(source.width, source.height));
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is unavailable in this browser.');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);
  return canvas;
}

export function buildExportFilename(filename: string, format: ExportFormat): string {
  const baseName = filename.replace(/\.[^.]+$/, '') || 'image';
  const extension = format === 'jpeg' ? 'jpg' : format;
  return `${baseName}-color-inverted.${extension}`;
}
