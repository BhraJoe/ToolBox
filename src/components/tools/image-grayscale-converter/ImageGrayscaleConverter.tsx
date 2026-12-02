import { useEffect, useRef, useState } from 'react';
import {
  Download,
  LoaderCircle,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  applyGrayscaleToImageData,
  buildGrayscaleFilename,
  canvasToBlob,
  createPreviewSourceCanvas,
  createSourceCanvas,
  DEFAULT_GRAYSCALE_OPTIONS,
  formatFileSize,
  getSupportedGrayscaleExportFormats,
  isSupportedGrayscaleImage,
  loadGrayscaleImage,
  MAX_IMAGE_PIXELS,
  MAX_IMAGE_SIZE_BYTES,
  type GrayscaleExportFormat,
  type GrayscaleMode,
  type GrayscaleOptions,
} from '../../../utils/imageGrayscaleConverter';
import './image-grayscale-converter.css';

type ViewMode = 'side-by-side' | 'original' | 'processed';
interface LoadedImage {
  file: File;
  url: string;
  width: number;
  height: number;
  sourceCanvas: HTMLCanvasElement;
  previewCanvas: HTMLCanvasElement;
}

const ACCEPT = 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp';

function greatestCommonDivisor(a: number, b: number): number {
  let left = a;
  let right = b;
  while (right !== 0) {
    [left, right] = [right, left % right];
  }
  return left;
}

function aspectRatio(width: number, height: number): string {
  const divisor = greatestCommonDivisor(width, height);
  return `${width / divisor}:${height / divisor}`;
}

export default function ImageGrayscaleConverter() {
  const inputRef = useRef<HTMLInputElement>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement>(null);
  const processedCanvasRef = useRef<HTMLCanvasElement>(null);
  const resultUrlRef = useRef<string | null>(null);

  const [loaded, setLoaded] = useState<LoadedImage | null>(null);
  const [options, setOptions] = useState<GrayscaleOptions>(DEFAULT_GRAYSCALE_OPTIONS);
  const [viewMode, setViewMode] = useState<ViewMode>('side-by-side');
  const [zoom, setZoom] = useState(100);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [exportFormat, setExportFormat] = useState<GrayscaleExportFormat>('png');
  const [quality, setQuality] = useState(90);
  const [backgroundColor, setBackgroundColor] = useState('#ffffff');
  const [resultInfo, setResultInfo] = useState<{ bytes: number; format: GrayscaleExportFormat } | null>(null);
  const [supportedFormats] = useState<GrayscaleExportFormat[]>(getSupportedGrayscaleExportFormats);

  useEffect(() => () => {
    if (loaded?.url) URL.revokeObjectURL(loaded.url);
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
  }, [loaded?.url]);

  useEffect(() => {
    if (!loaded) return;
    const timer = window.setTimeout(() => {
      setProcessing(true);
      const preview = createPreviewSourceCanvas(loaded.sourceCanvas);
      const context = preview.getContext('2d', { willReadFrequently: true });
      if (!context) {
        setProcessing(false);
        setError('Canvas processing is unavailable.');
        return;
      }
      const imageData = context.getImageData(0, 0, preview.width, preview.height);
      applyGrayscaleToImageData(imageData, options);
      context.putImageData(imageData, 0, 0);

      const canvas = processedCanvasRef.current;
      if (canvas) {
        canvas.width = preview.width;
        canvas.height = preview.height;
        const canvasContext = canvas.getContext('2d');
        canvasContext?.drawImage(preview, 0, 0);
      }
      setProcessing(false);
    }, 25);
    return () => window.clearTimeout(timer);
  }, [loaded, options]);

  useEffect(() => {
    if (!loaded || !originalCanvasRef.current) return;
    const canvas = originalCanvasRef.current;
    canvas.width = loaded.previewCanvas.width;
    canvas.height = loaded.previewCanvas.height;
    const context = canvas.getContext('2d');
    context?.drawImage(loaded.previewCanvas, 0, 0);
  }, [loaded]);

  const resetResult = () => {
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
    setResultInfo(null);
  };

  const resetWorkspace = () => {
    if (loaded?.url) URL.revokeObjectURL(loaded.url);
    resetResult();
    setLoaded(null);
    setOptions(DEFAULT_GRAYSCALE_OPTIONS);
    setZoom(100);
    setViewMode('side-by-side');
    setError(null);
    setSuccess(null);
  };

  const loadFile = async (file: File) => {
    setError(null);
    setSuccess(null);
    resetResult();
    if (!isSupportedGrayscaleImage(file)) {
      setError('Unsupported file type. Choose a PNG, JPG/JPEG, or WebP image.');
      return;
    }
    if (file.size === 0) {
      setError('This file is empty.');
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setError(`This image exceeds the ${formatFileSize(MAX_IMAGE_SIZE_BYTES)} size limit.`);
      return;
    }

    setLoading(true);
    if (loaded?.url) URL.revokeObjectURL(loaded.url);
    try {
      const loadedImage = await loadGrayscaleImage(file);
      if (loadedImage.width * loadedImage.height > MAX_IMAGE_PIXELS) {
        URL.revokeObjectURL(loadedImage.url);
        throw new Error('This image exceeds 40 million pixels and may exceed browser memory limits.');
      }
      if (loadedImage.width > 32767 || loadedImage.height > 32767) {
        URL.revokeObjectURL(loadedImage.url);
        throw new Error('This image dimension exceeds the browser canvas limit.');
      }
      const sourceCanvas = createSourceCanvas(loadedImage.image, loadedImage.width, loadedImage.height);
      const previewCanvas = createPreviewSourceCanvas(sourceCanvas);
      setLoaded({
        file,
        url: loadedImage.url,
        width: loadedImage.width,
        height: loadedImage.height,
        sourceCanvas,
        previewCanvas,
      });
      setOptions(DEFAULT_GRAYSCALE_OPTIONS);
      setSuccess('Image loaded locally. Adjustments are applied in your browser.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The image could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!loaded) return;
    setError(null);
    setSuccess(null);
    setProcessing(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = loaded.width;
      canvas.height = loaded.height;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('Canvas processing is unavailable.');
      context.drawImage(loaded.sourceCanvas, 0, 0);
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      applyGrayscaleToImageData(imageData, options);
      context.putImageData(imageData, 0, 0);

      const blob = await canvasToBlob(
        canvas,
        exportFormat,
        quality / 100,
        backgroundColor,
      );
      resetResult();
      const url = URL.createObjectURL(blob);
      resultUrlRef.current = url;
      setResultInfo({ bytes: blob.size, format: exportFormat });
      const link = document.createElement('a');
      link.href = url;
      link.download = buildGrayscaleFilename(loaded.file.name, exportFormat);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setSuccess(`${buildGrayscaleFilename(loaded.file.name, exportFormat)} downloaded.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The processed image could not be downloaded.');
    } finally {
      setProcessing(false);
    }
  };

  const updateOption = <Key extends keyof GrayscaleOptions>(key: Key, value: GrayscaleOptions[Key]) => {
    resetResult();
    setOptions((current) => ({ ...current, [key]: value }));
  };

  const handleResetAdjustments = () => {
    resetResult();
    setOptions(DEFAULT_GRAYSCALE_OPTIONS);
  };

  return (
    <div className="image-grayscale-converter">
      <section className="image-grayscale-converter__upload" aria-labelledby="igc-upload-heading">
        <div className="image-grayscale-converter__heading">
          <div>
            <span>01 / Upload</span>
            <h2 id="igc-upload-heading">Choose an image</h2>
          </div>
          <span className="image-grayscale-converter__privacy"><ShieldCheck size={14} /> Processed locally</span>
        </div>
        <div
          className={`image-grayscale-converter__dropzone${dragging ? ' image-grayscale-converter__dropzone--active' : ''}`}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files?.[0];
            if (file) void loadFile(file);
          }}
        >
          <div className="image-grayscale-converter__upload-icon"><Upload size={22} /></div>
          <div>
            <strong>Drag and drop an image</strong>
            <span>PNG, JPG/JPEG or WebP · up to {formatFileSize(MAX_IMAGE_SIZE_BYTES)}</span>
          </div>
          <button type="button" className="image-grayscale-converter__button" onClick={() => inputRef.current?.click()}>
            Browse Files
          </button>
          <input
            ref={inputRef}
            className="image-grayscale-converter__file-input"
            type="file"
            accept={ACCEPT}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void loadFile(file);
            }}
          />
        </div>
      </section>

      {(loading || processing) && (
        <div className="image-grayscale-converter__status image-grayscale-converter__status--info" role="status">
          <LoaderCircle size={16} className="image-grayscale-converter__spinner" />
          {loading ? 'Loading image…' : 'Processing pixels…'}
        </div>
      )}
      {error && (
        <div className="image-grayscale-converter__status image-grayscale-converter__status--error" role="alert">
          <span>{error}</span>
          <button type="button" aria-label="Dismiss error" onClick={() => setError(null)}><X size={15} /></button>
        </div>
      )}
      {success && (
        <div className="image-grayscale-converter__status image-grayscale-converter__status--success" role="status">
          {success}
        </div>
      )}

      {loaded && (
        <>
          <div className="image-grayscale-converter__workspace">
            <section className="image-grayscale-converter__comparison" aria-labelledby="igc-preview-heading">
              <div className="image-grayscale-converter__comparison-toolbar">
                <div>
                  <span>02 / Compare</span>
                  <h2 id="igc-preview-heading">Image preview</h2>
                </div>
                <div className="image-grayscale-converter__view-switch" role="group" aria-label="Comparison view">
                  <button type="button" className={viewMode === 'side-by-side' ? 'active' : ''} onClick={() => setViewMode('side-by-side')}>Compare</button>
                  <button type="button" className={viewMode === 'original' ? 'active' : ''} onClick={() => setViewMode('original')}>Original</button>
                  <button type="button" className={viewMode === 'processed' ? 'active' : ''} onClick={() => setViewMode('processed')}>Processed</button>
                </div>
              </div>

              <div className="image-grayscale-converter__zoom-toolbar">
                <button type="button" aria-label="Zoom out" onClick={() => setZoom((value) => Math.max(25, value - 25))}><Minus size={15} /></button>
                <span>{zoom}%</span>
                <button type="button" aria-label="Zoom in" onClick={() => setZoom((value) => Math.min(300, value + 25))}><Plus size={15} /></button>
                <button type="button" className="image-grayscale-converter__fit" onClick={() => setZoom(100)}>Fit</button>
              </div>

              <div className={`image-grayscale-converter__previews image-grayscale-converter__previews--${viewMode}`}>
                {(viewMode === 'side-by-side' || viewMode === 'original') && (
                  <div className="image-grayscale-converter__image-panel">
                    <span>Original</span>
                    <div className="image-grayscale-converter__preview-frame">
                      <canvas
                        ref={originalCanvasRef}
                        style={{ width: `${zoom}%`, maxWidth: 'none' }}
                        aria-label="Original image preview"
                      />
                    </div>
                  </div>
                )}
                {(viewMode === 'side-by-side' || viewMode === 'processed') && (
                  <div className="image-grayscale-converter__image-panel">
                    <span>Processed</span>
                    <div className="image-grayscale-converter__preview-frame">
                      <canvas
                        ref={processedCanvasRef}
                        style={{ width: `${zoom}%`, maxWidth: 'none' }}
                        aria-label="Grayscale processed image preview"
                      />
                    </div>
                  </div>
                )}
              </div>
            </section>

            <aside className="image-grayscale-converter__controls" aria-labelledby="igc-controls-heading">
              <div className="image-grayscale-converter__heading image-grayscale-converter__heading--compact">
                <div>
                  <span>03 / Adjust</span>
                  <h2 id="igc-controls-heading">Conversion controls</h2>
                </div>
              </div>

              <label className="image-grayscale-converter__field">
                <span>Grayscale mode</span>
                <select value={options.mode} onChange={(event) => updateOption('mode', event.target.value as GrayscaleMode)}>
                  <option value="standard">Standard grayscale</option>
                  <option value="average">Average grayscale</option>
                  <option value="lightness">Lightness grayscale</option>
                  <option value="black-white">High-contrast black and white</option>
                  <option value="sepia">Sepia</option>
                </select>
              </label>

              <RangeControl label="Grayscale intensity" value={options.intensity} min={0} max={100} unit="%" onChange={(value) => updateOption('intensity', value)} />
              {options.mode === 'sepia' && (
                <RangeControl label="Sepia intensity" value={options.sepiaIntensity} min={0} max={100} unit="%" onChange={(value) => updateOption('sepiaIntensity', value)} />
              )}
              {options.mode === 'black-white' && (
                <RangeControl label="Black and white threshold" value={options.threshold} min={0} max={255} onChange={(value) => updateOption('threshold', value)} />
              )}
              <RangeControl label="Brightness" value={options.brightness} min={-100} max={100} onChange={(value) => updateOption('brightness', value)} />
              <RangeControl label="Contrast" value={options.contrast} min={-100} max={100} onChange={(value) => updateOption('contrast', value)} />

              <label className="image-grayscale-converter__checkbox">
                <input type="checkbox" checked={options.preserveTransparency} onChange={(event) => updateOption('preserveTransparency', event.target.checked)} />
                Preserve original transparency
              </label>

              <button type="button" className="image-grayscale-converter__reset" onClick={handleResetAdjustments}>
                <RotateCcw size={14} /> Reset adjustments
              </button>
            </aside>
          </div>

          <section className="image-grayscale-converter__export" aria-labelledby="igc-export-heading">
            <div className="image-grayscale-converter__heading image-grayscale-converter__heading--compact">
              <div>
                <span>04 / Export</span>
                <h2 id="igc-export-heading">Download processed image</h2>
              </div>
            </div>

            <div className="image-grayscale-converter__export-grid">
              <label className="image-grayscale-converter__field">
                <span>Output format</span>
                <select value={exportFormat} onChange={(event) => { resetResult(); setExportFormat(event.target.value as GrayscaleExportFormat); }}>
                  {(['png', 'jpeg', 'webp'] as GrayscaleExportFormat[]).map((format) => (
                    <option key={format} value={format} disabled={!supportedFormats.includes(format)}>
                      {format === 'jpeg' ? 'JPG/JPEG' : format.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>
              {exportFormat !== 'png' && (
                <RangeControl label="Quality" value={quality} min={1} max={100} unit="%" onChange={(value) => { resetResult(); setQuality(value); }} />
              )}
              {exportFormat === 'jpeg' && (
                <label className="image-grayscale-converter__field">
                  <span>JPG background color</span>
                  <input type="color" value={backgroundColor} onChange={(event) => { resetResult(); setBackgroundColor(event.target.value); }} />
                </label>
              )}
              <button type="button" className="image-grayscale-converter__download" onClick={() => void handleDownload()} disabled={processing}>
                {processing ? <LoaderCircle size={16} className="image-grayscale-converter__spinner" /> : <Download size={16} />}
                Download image
              </button>
            </div>

            <dl className="image-grayscale-converter__metadata">
              <div><dt>Filename</dt><dd>{loaded.file.name}</dd></div>
              <div><dt>Format</dt><dd>{loaded.file.type || 'Unknown'}</dd></div>
              <div><dt>Dimensions</dt><dd>{loaded.width.toLocaleString()} × {loaded.height.toLocaleString()} px</dd></div>
              <div><dt>File size</dt><dd>{formatFileSize(loaded.file.size)}</dd></div>
              <div><dt>Aspect ratio</dt><dd>{aspectRatio(loaded.width, loaded.height)}</dd></div>
              {resultInfo && (
                <>
                  <div><dt>Output size</dt><dd>{formatFileSize(resultInfo.bytes)}</dd></div>
                  <div><dt>Output format</dt><dd>{resultInfo.format.toUpperCase()}</dd></div>
                </>
              )}
            </dl>
          </section>

          <div className="image-grayscale-converter__footer-actions">
            <button type="button" onClick={() => inputRef.current?.click()}><Upload size={14} /> Upload another</button>
            <button type="button" onClick={resetWorkspace}><Trash2 size={14} /> Clear image</button>
          </div>
        </>
      )}
    </div>
  );
}

interface RangeControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChange: (value: number) => void;
}

function RangeControl({ label, value, min, max, unit = '', onChange }: RangeControlProps) {
  return (
    <label className="image-grayscale-converter__range">
      <span className="image-grayscale-converter__range-heading">
        <span>{label}</span>
        <output>{value}{unit}</output>
      </span>
      <input type="range" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}
