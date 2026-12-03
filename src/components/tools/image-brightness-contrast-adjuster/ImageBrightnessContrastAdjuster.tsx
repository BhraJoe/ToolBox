import { useEffect, useRef, useState } from 'react';
import {
  Download,
  LoaderCircle,
  Minus,
  Plus,
  Redo2,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import {
  ADJUSTMENT_PRESETS,
  adjustmentCanvasToBlob,
  applyImageAdjustments,
  buildAdjustedFilename,
  createAdjustmentPreviewCanvas,
  createAdjustmentSourceCanvas,
  DEFAULT_ADJUSTMENTS,
  formatFileSize,
  getSupportedAdjustmentExportFormats,
  isSupportedAdjustmentImage,
  loadAdjustmentImage,
  MAX_IMAGE_PIXELS,
  MAX_IMAGE_SIZE_BYTES,
  type AdjustmentExportFormat,
  type ImageAdjustments,
} from '../../../utils/imageBrightnessContrast';
import './image-brightness-contrast-adjuster.css';

type ViewMode = 'side-by-side' | 'original' | 'adjusted';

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
  while (right !== 0) [left, right] = [right, left % right];
  return left;
}

function aspectRatio(width: number, height: number): string {
  const divisor = greatestCommonDivisor(width, height);
  return `${width / divisor}:${height / divisor}`;
}

export default function ImageBrightnessContrastAdjuster() {
  const inputRef = useRef<HTMLInputElement>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement>(null);
  const adjustedCanvasRef = useRef<HTMLCanvasElement>(null);
  const resultUrlRef = useRef<string | null>(null);
  const dragHistoryRef = useRef<ImageAdjustments | null>(null);
  const undoRef = useRef<ImageAdjustments[]>([]);
  const redoRef = useRef<ImageAdjustments[]>([]);

  const [loaded, setLoaded] = useState<LoadedImage | null>(null);
  const [adjustments, setAdjustments] = useState<ImageAdjustments>(DEFAULT_ADJUSTMENTS);
  const [viewMode, setViewMode] = useState<ViewMode>('side-by-side');
  const [zoom, setZoom] = useState(100);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [exportFormat, setExportFormat] = useState<AdjustmentExportFormat>('png');
  const [quality, setQuality] = useState(90);
  const [backgroundColor, setBackgroundColor] = useState('#ffffff');
  const [resultInfo, setResultInfo] = useState<{ bytes: number; format: AdjustmentExportFormat } | null>(null);
  const [supportedFormats] = useState<AdjustmentExportFormat[]>(getSupportedAdjustmentExportFormats);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  useEffect(() => () => {
    if (loaded?.url) URL.revokeObjectURL(loaded.url);
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
  }, [loaded?.url]);

  useEffect(() => {
    if (!loaded) return;
    const timer = window.setTimeout(() => {
      setProcessing(true);
      const preview = createAdjustmentPreviewCanvas(loaded.sourceCanvas);
      const context = preview.getContext('2d', { willReadFrequently: true });
      if (!context) {
        setProcessing(false);
        setError('Canvas processing is unavailable.');
        return;
      }
      const imageData = context.getImageData(0, 0, preview.width, preview.height);
      applyImageAdjustments(imageData, adjustments);
      context.putImageData(imageData, 0, 0);
      const canvas = adjustedCanvasRef.current;
      if (canvas) {
        canvas.width = preview.width;
        canvas.height = preview.height;
        canvas.getContext('2d')?.drawImage(preview, 0, 0);
      }
      setProcessing(false);
    }, 25);
    return () => window.clearTimeout(timer);
  }, [loaded, adjustments]);

  useEffect(() => {
    if (!loaded || !originalCanvasRef.current) return;
    const canvas = originalCanvasRef.current;
    canvas.width = loaded.previewCanvas.width;
    canvas.height = loaded.previewCanvas.height;
    canvas.getContext('2d')?.drawImage(loaded.previewCanvas, 0, 0);
  }, [loaded]);

  const resetResult = () => {
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
    setResultInfo(null);
  };

  const pushUndo = (state: ImageAdjustments) => {
    undoRef.current = [...undoRef.current.slice(-29), { ...state }];
    redoRef.current = [];
    setCanUndo(undoRef.current.length > 0);
    setCanRedo(false);
  };

  const updateAdjustment = <Key extends keyof ImageAdjustments>(key: Key, value: ImageAdjustments[Key]) => {
    resetResult();
    if (!dragHistoryRef.current) dragHistoryRef.current = { ...adjustments };
    setAdjustments((current) => ({ ...current, [key]: value }));
  };

  const finishSliderChange = () => {
    if (dragHistoryRef.current) {
      pushUndo(dragHistoryRef.current);
      dragHistoryRef.current = null;
    }
  };

  const applyStateAndPush = (next: ImageAdjustments) => {
    pushUndo(adjustments);
    resetResult();
    setAdjustments(next);
  };

  const resetAdjustments = () => applyStateAndPush({ ...DEFAULT_ADJUSTMENTS });

  const resetControl = (key: keyof ImageAdjustments) => {
    applyStateAndPush({ ...adjustments, [key]: 0 });
  };

  const undo = () => {
    const previous = undoRef.current.pop();
    if (!previous) return;
    redoRef.current.push({ ...adjustments });
    resetResult();
    setAdjustments(previous);
    setCanUndo(undoRef.current.length > 0);
    setCanRedo(redoRef.current.length > 0);
  };

  const redo = () => {
    const next = redoRef.current.pop();
    if (!next) return;
    undoRef.current.push({ ...adjustments });
    resetResult();
    setAdjustments(next);
    setCanUndo(undoRef.current.length > 0);
    setCanRedo(redoRef.current.length > 0);
  };

  const loadFile = async (file: File) => {
    setError(null);
    setSuccess(null);
    resetResult();
    if (!isSupportedAdjustmentImage(file)) {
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
      const loadedImage = await loadAdjustmentImage(file);
      if (loadedImage.width * loadedImage.height > MAX_IMAGE_PIXELS) {
        URL.revokeObjectURL(loadedImage.url);
        throw new Error('This image exceeds 40 million pixels and may exceed browser memory limits.');
      }
      if (loadedImage.width > 32767 || loadedImage.height > 32767) {
        URL.revokeObjectURL(loadedImage.url);
        throw new Error('This image dimension exceeds the browser canvas limit.');
      }
      const sourceCanvas = createAdjustmentSourceCanvas(loadedImage.image, loadedImage.width, loadedImage.height);
      const previewCanvas = createAdjustmentPreviewCanvas(sourceCanvas);
      setLoaded({
        file,
        url: loadedImage.url,
        width: loadedImage.width,
        height: loadedImage.height,
        sourceCanvas,
        previewCanvas,
      });
      setAdjustments({ ...DEFAULT_ADJUSTMENTS });
      undoRef.current = [];
      redoRef.current = [];
      setCanUndo(false);
      setCanRedo(false);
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
      applyImageAdjustments(imageData, adjustments);
      context.putImageData(imageData, 0, 0);
      const blob = await adjustmentCanvasToBlob(canvas, exportFormat, quality / 100, backgroundColor);
      resetResult();
      const url = URL.createObjectURL(blob);
      resultUrlRef.current = url;
      setResultInfo({ bytes: blob.size, format: exportFormat });
      const link = document.createElement('a');
      link.href = url;
      link.download = buildAdjustedFilename(loaded.file.name, exportFormat);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setSuccess(`${buildAdjustedFilename(loaded.file.name, exportFormat)} downloaded.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The adjusted image could not be downloaded.');
    } finally {
      setProcessing(false);
    }
  };

  const resetWorkspace = () => {
    if (loaded?.url) URL.revokeObjectURL(loaded.url);
    resetResult();
    setLoaded(null);
    setAdjustments({ ...DEFAULT_ADJUSTMENTS });
    undoRef.current = [];
    redoRef.current = [];
    setCanUndo(false);
    setCanRedo(false);
    setZoom(100);
    setViewMode('side-by-side');
    setError(null);
    setSuccess(null);
  };

  const controls: Array<{ key: keyof ImageAdjustments; label: string; min: number; max: number }> = [
    { key: 'brightness', label: 'Brightness', min: -100, max: 100 },
    { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
    { key: 'exposure', label: 'Exposure', min: -100, max: 100 },
    { key: 'highlights', label: 'Highlights', min: -100, max: 100 },
    { key: 'shadows', label: 'Shadows', min: -100, max: 100 },
    { key: 'gamma', label: 'Gamma', min: -50, max: 100 },
    { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
    { key: 'temperature', label: 'Temperature', min: -100, max: 100 },
    { key: 'tint', label: 'Tint', min: -100, max: 100 },
  ];

  return (
    <div className="ibca">
      <section className="ibca__upload" aria-labelledby="ibca-upload-heading">
        <div className="ibca__heading">
          <div><span>01 / Upload</span><h2 id="ibca-upload-heading">Choose an image</h2></div>
          <span className="ibca__privacy"><ShieldCheck size={14} /> Processed locally</span>
        </div>
        <div
          className={`ibca__dropzone${dragging ? ' ibca__dropzone--active' : ''}`}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files?.[0];
            if (file) void loadFile(file);
          }}
        >
          <div className="ibca__upload-icon"><Upload size={22} /></div>
          <div><strong>Drag and drop an image</strong><span>PNG, JPG/JPEG or WebP · up to {formatFileSize(MAX_IMAGE_SIZE_BYTES)}</span></div>
          <button type="button" className="ibca__button" onClick={() => inputRef.current?.click()}>Browse Files</button>
          <input ref={inputRef} className="ibca__file-input" type="file" accept={ACCEPT} onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void loadFile(file);
          }} />
        </div>
      </section>

      {(loading || processing) && (
        <div className="ibca__status ibca__status--info" role="status">
          <LoaderCircle size={16} className="ibca__spinner" />
          {loading ? 'Loading image…' : 'Processing pixels…'}
        </div>
      )}
      {error && <div className="ibca__status ibca__status--error" role="alert"><span>{error}</span><button type="button" aria-label="Dismiss error" onClick={() => setError(null)}><X size={15} /></button></div>}
      {success && <div className="ibca__status ibca__status--success" role="status">{success}</div>}

      {loaded && (
        <>
          <div className="ibca__workspace">
            <section className="ibca__comparison" aria-labelledby="ibca-preview-heading">
              <div className="ibca__comparison-toolbar">
                <div><span>02 / Compare</span><h2 id="ibca-preview-heading">Image preview</h2></div>
                <div className="ibca__view-switch" role="group" aria-label="Comparison view">
                  <button type="button" className={viewMode === 'side-by-side' ? 'active' : ''} onClick={() => setViewMode('side-by-side')}>Compare</button>
                  <button type="button" className={viewMode === 'original' ? 'active' : ''} onClick={() => setViewMode('original')}>Original</button>
                  <button type="button" className={viewMode === 'adjusted' ? 'active' : ''} onClick={() => setViewMode('adjusted')}>Adjusted</button>
                </div>
              </div>
              <div className="ibca__zoom-toolbar">
                <button type="button" aria-label="Zoom out" onClick={() => setZoom((value) => Math.max(25, value - 25))}><Minus size={15} /></button>
                <span>{zoom}%</span>
                <button type="button" aria-label="Zoom in" onClick={() => setZoom((value) => Math.min(300, value + 25))}><Plus size={15} /></button>
                <button type="button" className="ibca__fit" onClick={() => setZoom(100)}>Fit</button>
              </div>
              <div className={`ibca__previews ibca__previews--${viewMode}`}>
                {(viewMode === 'side-by-side' || viewMode === 'original') && (
                  <div className="ibca__image-panel"><span>Original</span><div className="ibca__preview-frame"><canvas ref={originalCanvasRef} style={{ width: `${zoom}%`, maxWidth: 'none' }} aria-label="Original image preview" /></div></div>
                )}
                {(viewMode === 'side-by-side' || viewMode === 'adjusted') && (
                  <div className="ibca__image-panel"><span>Adjusted</span><div className="ibca__preview-frame"><canvas ref={adjustedCanvasRef} style={{ width: `${zoom}%`, maxWidth: 'none' }} aria-label="Adjusted image preview" /></div></div>
                )}
              </div>
            </section>

            <aside className="ibca__controls" aria-labelledby="ibca-controls-heading">
              <div className="ibca__heading ibca__heading--compact">
                <div><span>03 / Adjust</span><h2 id="ibca-controls-heading">Image controls</h2></div>
                <div className="ibca__history">
                  <button type="button" aria-label="Undo" onClick={undo} disabled={!canUndo}><Undo2 size={15} /></button>
                  <button type="button" aria-label="Redo" onClick={redo} disabled={!canRedo}><Redo2 size={15} /></button>
                </div>
              </div>

              <div className="ibca__presets" aria-label="Adjustment presets">
                {Object.keys(ADJUSTMENT_PRESETS).map((name) => (
                  <button
                    type="button"
                    key={name}
                    onClick={() => applyStateAndPush({ ...ADJUSTMENT_PRESETS[name] })}
                  >{name}</button>
                ))}
              </div>

              {controls.map((control) => (
                <RangeControl
                  key={control.key}
                  label={control.label}
                  value={adjustments[control.key]}
                  min={control.min}
                  max={control.max}
                  onChange={(value) => updateAdjustment(control.key, value)}
                  onFinish={finishSliderChange}
                  onReset={() => resetControl(control.key)}
                />
              ))}
              <button type="button" className="ibca__reset" onClick={resetAdjustments}><RotateCcw size={14} /> Reset all adjustments</button>
            </aside>
          </div>

          <section className="ibca__export" aria-labelledby="ibca-export-heading">
            <div className="ibca__heading ibca__heading--compact"><div><span>04 / Export</span><h2 id="ibca-export-heading">Download adjusted image</h2></div></div>
            <div className="ibca__export-grid">
              <label className="ibca__field"><span>Output format</span>
                <select value={exportFormat} onChange={(event) => { resetResult(); setExportFormat(event.target.value as AdjustmentExportFormat); }}>
                  {(['png', 'jpeg', 'webp'] as AdjustmentExportFormat[]).map((format) => (
                    <option key={format} value={format} disabled={!supportedFormats.includes(format)}>
                      {format === 'jpeg' ? 'JPG/JPEG' : format.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>
              {exportFormat !== 'png' && (
                <RangeControl label="Quality" value={quality} min={1} max={100} unit="%" onChange={(value) => { resetResult(); setQuality(value); }} onFinish={() => undefined} onReset={() => setQuality(90)} />
              )}
              {exportFormat === 'jpeg' && (
                <label className="ibca__field"><span>JPG background color</span><input type="color" value={backgroundColor} onChange={(event) => { resetResult(); setBackgroundColor(event.target.value); }} /></label>
              )}
              <button type="button" className="ibca__download" onClick={() => void handleDownload()} disabled={processing}>
                {processing ? <LoaderCircle size={16} className="ibca__spinner" /> : <Download size={16} />} Download image
              </button>
            </div>
            <dl className="ibca__metadata">
              <div><dt>Filename</dt><dd>{loaded.file.name}</dd></div>
              <div><dt>Format</dt><dd>{loaded.file.type || 'Unknown'}</dd></div>
              <div><dt>Dimensions</dt><dd>{loaded.width.toLocaleString()} × {loaded.height.toLocaleString()} px</dd></div>
              <div><dt>File size</dt><dd>{formatFileSize(loaded.file.size)}</dd></div>
              <div><dt>Aspect ratio</dt><dd>{aspectRatio(loaded.width, loaded.height)}</dd></div>
              {resultInfo && <><div><dt>Output size</dt><dd>{formatFileSize(resultInfo.bytes)}</dd></div><div><dt>Output format</dt><dd>{resultInfo.format.toUpperCase()}</dd></div></>}
            </dl>
          </section>
          <div className="ibca__footer-actions">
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
  onFinish: () => void;
  onReset: () => void;
}

function RangeControl({ label, value, min, max, unit = '', onChange, onFinish, onReset }: RangeControlProps) {
  return (
    <div className="ibca__range">
      <div className="ibca__range-heading"><label>{label}</label><div><output>{value}{unit}</output><button type="button" onClick={onReset} aria-label={`Reset ${label}`}><RotateCcw size={12} /></button></div></div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        onPointerUp={onFinish}
        onPointerCancel={onFinish}
        onKeyUp={onFinish}
        onBlur={onFinish}
      />
    </div>
  );
}
