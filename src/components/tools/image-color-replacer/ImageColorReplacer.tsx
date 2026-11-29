import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Image as ImageIcon, LoaderCircle, Plus, RotateCcw, Trash2, Upload } from 'lucide-react';
import {
  applyReplacementRules,
  canvasToBlob,
  downloadBlob,
  formatFileSize,
  formatHsl,
  formatRgb,
  getSupportedExportFormats,
  isSupportedImageFile,
  loadImageFile,
  MAX_IMAGE_PIXELS,
  MAX_IMAGE_SIZE_BYTES,
  parseHexColor,
  rgbToHex,
  type ColorReplacementRule,
  type ReplacerExportFormat,
  type RgbColor,
} from '../../../utils/imageColorReplacer';
import './image-color-replacer.css';

interface ReplacementCardProps {
  rule: ColorReplacementRule;
  index: number;
  onChange: (rule: ColorReplacementRule) => void;
  onRemove: () => void;
}

function ReplacementCard({ rule, index, onChange, onRemove }: ReplacementCardProps) {
  const [sourceHex, setSourceHex] = useState(rgbToHex(rule.source));
  const [sourceError, setSourceError] = useState('');
  const [replacementHex, setReplacementHex] = useState(rgbToHex(rule.replacement));
  const [replacementError, setReplacementError] = useState('');

  useEffect(() => setSourceHex(rgbToHex(rule.source)), [rule.source]);
  useEffect(() => setReplacementHex(rgbToHex(rule.replacement)), [rule.replacement]);

  const updateSourceHex = (value: string) => {
    setSourceHex(value);
    try {
      onChange({ ...rule, source: parseHexColor(value) });
      setSourceError('');
    } catch (error) {
      setSourceError(error instanceof Error ? error.message : 'Invalid HEX value.');
    }
  };

  const updateReplacementHex = (value: string) => {
    setReplacementHex(value);
    try {
      onChange({ ...rule, replacement: parseHexColor(value) });
      setReplacementError('');
    } catch (error) {
      setReplacementError(error instanceof Error ? error.message : 'Invalid HEX value.');
    }
  };

  return (
    <section className="image-color-replacer__rule">
      <div className="image-color-replacer__rule-head">
        <label className="image-color-replacer__enable">
          <input type="checkbox" checked={rule.enabled} onChange={(event) => onChange({ ...rule, enabled: event.target.checked })} />
          Rule {index + 1}
        </label>
        <button type="button" className="image-color-replacer__icon-button" onClick={onRemove} title={`Remove rule ${index + 1}`}><Trash2 size={15} /></button>
      </div>
      <div className="image-color-replacer__color-grid">
        <div className="image-color-replacer__color-field">
          <label>Source</label>
          <div className="image-color-replacer__color-row">
            <input type="color" value={rgbToHex(rule.source)} onChange={(event) => {
              try { onChange({ ...rule, source: parseHexColor(event.target.value) }); } catch { /* Native color values are valid. */ }
            }} aria-label={`Rule ${index + 1} source color`} />
            <input type="text" value={sourceHex} onChange={(event) => updateSourceHex(event.target.value)} aria-invalid={Boolean(sourceError)} />
          </div>
          {sourceError && <span className="image-color-replacer__error">{sourceError}</span>}
        </div>
        <div className="image-color-replacer__color-field">
          <label>Replacement</label>
          <div className="image-color-replacer__color-row">
            <input type="color" value={rgbToHex(rule.replacement)} onChange={(event) => {
              try { onChange({ ...rule, replacement: parseHexColor(event.target.value) }); } catch { /* Native color values are valid. */ }
            }} aria-label={`Rule ${index + 1} replacement color`} />
            <input type="text" value={replacementHex} onChange={(event) => updateReplacementHex(event.target.value)} aria-invalid={Boolean(replacementError)} />
          </div>
          {replacementError && <span className="image-color-replacer__error">{replacementError}</span>}
        </div>
      </div>
      <label className="image-color-replacer__range" htmlFor={`tolerance-${rule.id}`}>
        <span>Matching tolerance</span><output>{rule.tolerance}</output>
      </label>
      <input id={`tolerance-${rule.id}`} type="range" min={0} max={100} value={rule.tolerance} onChange={(event) => onChange({ ...rule, tolerance: Number(event.target.value) })} />
      <div className="image-color-replacer__range-labels"><span>Exact</span><span>Medium</span><span>Broad</span></div>
      <label className="image-color-replacer__checkbox">
        <input type="checkbox" checked={rule.connected} onChange={(event) => onChange({ ...rule, connected: event.target.checked })} />
        Replace only connected region
      </label>
    </section>
  );
}

export default function ImageColorReplacer() {
  const inputRef = useRef<HTMLInputElement>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement>(null);
  const editedCanvasRef = useRef<HTMLCanvasElement>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewTimerRef = useRef<number | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState<{ text: string; kind: 'success' | 'error' | 'info' } | null>(null);
  const [opacity, setOpacity] = useState(100);
  const [rules, setRules] = useState<ColorReplacementRule[]>([]);
  const [selectedMarker, setSelectedMarker] = useState<{ x: number; y: number } | null>(null);
  const [previewView, setPreviewView] = useState<'original' | 'edited' | 'compare'>('compare');
  const [zoom, setZoom] = useState(100);
  const [exportFormat, setExportFormat] = useState<ReplacerExportFormat>('png');
  const [quality, setQuality] = useState(92);
  const [jpegBackground, setJpegBackground] = useState('#ffffff');
  const [outputSize, setOutputSize] = useState<number | null>(null);

  useEffect(() => () => {
    if (originalUrl) URL.revokeObjectURL(originalUrl);
  }, [originalUrl]);

  const renderPreview = useCallback(() => {
    const source = sourceCanvasRef.current;
    const editedCanvas = editedCanvasRef.current;
    if (!source || !editedCanvas) return;
    editedCanvas.width = source.width;
    editedCanvas.height = source.height;
    const result = applyReplacementRules(source, rules, opacity);
    const context = editedCanvas.getContext('2d');
    if (context) context.drawImage(result, 0, 0);
  }, [opacity, rules]);

  useEffect(() => {
    if (previewTimerRef.current !== null) window.clearTimeout(previewTimerRef.current);
    previewTimerRef.current = window.setTimeout(renderPreview, 180);
    return () => {
      if (previewTimerRef.current !== null) window.clearTimeout(previewTimerRef.current);
    };
  }, [renderPreview]);

  useEffect(() => {
    const source = sourceCanvasRef.current;
    const originalCanvas = originalCanvasRef.current;
    if (!source || !originalCanvas || !file) return;
    originalCanvas.width = source.width;
    originalCanvas.height = source.height;
    originalCanvas.getContext('2d')?.drawImage(source, 0, 0);
  }, [file]);

  const resetWorkspace = useCallback(() => {
    if (originalUrl) URL.revokeObjectURL(originalUrl);
    setFile(null);
    setOriginalUrl(null);
    setDimensions({ width: 0, height: 0 });
    setRules([]);
    setSelectedMarker(null);
    setOpacity(100);
    setOutputSize(null);
    setMessage(null);
    sourceCanvasRef.current = null;
  }, [originalUrl]);

  const addFile = async (nextFile: File) => {
    setMessage(null);
    if (!isSupportedImageFile(nextFile)) {
      setMessage({ text: 'Choose a PNG, JPG/JPEG or WebP image.', kind: 'error' });
      return;
    }
    if (nextFile.size > MAX_IMAGE_SIZE_BYTES) {
      setMessage({ text: 'This image exceeds the 30 MB upload limit.', kind: 'error' });
      return;
    }
    try {
      setProcessing(true);
      const loaded = await loadImageFile(nextFile);
      if (loaded.width * loaded.height > MAX_IMAGE_PIXELS) {
        URL.revokeObjectURL(loaded.url);
        setMessage({ text: 'This image exceeds the 40 megapixel browser-memory limit.', kind: 'error' });
        return;
      }
      if (originalUrl) URL.revokeObjectURL(originalUrl);
      const source = document.createElement('canvas');
      source.width = loaded.width;
      source.height = loaded.height;
      const context = source.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('Canvas processing is unavailable.');
      context.drawImage(loaded.image, 0, 0);
      sourceCanvasRef.current = source;

      const originalCanvas = originalCanvasRef.current;
      if (originalCanvas) {
        originalCanvas.width = loaded.width;
        originalCanvas.height = loaded.height;
        originalCanvas.getContext('2d')?.drawImage(source, 0, 0);
      }
      setFile(nextFile);
      setOriginalUrl(loaded.url);
      setDimensions({ width: loaded.width, height: loaded.height });
      setRules([{
        id: crypto.randomUUID(),
        source: { red: 255, green: 0, blue: 0 },
        replacement: { red: 0, green: 0, blue: 255 },
        tolerance: 18,
        enabled: true,
        connected: false,
      }]);
      setSelectedMarker(null);
      setOutputSize(null);
      setMessage({ text: 'Image loaded locally. Click the original image to select a source pixel.', kind: 'success' });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : 'The image could not be loaded.', kind: 'error' });
    } finally {
      setProcessing(false);
    }
  };

  const updateRule = (nextRule: ColorReplacementRule) => {
    setRules((current) => current.map((rule) => rule.id === nextRule.id ? nextRule : rule));
  };

  const sampleCanvas = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const source = sourceCanvasRef.current;
    if (!source) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(source.width - 1, Math.round((event.clientX - rect.left) / rect.width * source.width)));
    const y = Math.max(0, Math.min(source.height - 1, Math.round((event.clientY - rect.top) / rect.height * source.height)));
    const context = source.getContext('2d', { willReadFrequently: true });
    if (!context) return;
    const pixel = context.getImageData(x, y, 1, 1).data;
    if (pixel[3] === 0) {
      setMessage({ text: 'Transparent pixels cannot be used as a source color.', kind: 'info' });
      return;
    }
    const sourceColor = { red: pixel[0], green: pixel[1], blue: pixel[2] };
    setSelectedMarker({ x, y });
    setRules((current) => current.map((rule, index) =>
      index === 0 ? { ...rule, source: sourceColor, startX: x, startY: y } : rule,
    ));
  };

  const download = async () => {
    if (!sourceCanvasRef.current) return;
    setProcessing(true);
    setOutputSize(null);
    try {
      const supported = getSupportedExportFormats();
      if (!supported.includes(exportFormat)) throw new Error(`${exportFormat.toUpperCase()} export is not supported by this browser.`);
      const result = applyReplacementRules(sourceCanvasRef.current, rules, opacity);
      if (exportFormat === 'jpeg') {
        const context = result.getContext('2d');
        if (!context) throw new Error('Canvas processing is unavailable.');
        context.globalCompositeOperation = 'destination-over';
        context.fillStyle = jpegBackground;
        context.fillRect(0, 0, result.width, result.height);
      }
      const blob = await canvasToBlob(result, exportFormat, quality / 100);
      setOutputSize(blob.size);
      const baseName = (file?.name || 'image').replace(/\.[^.]+$/, '') || 'image';
      const extension = exportFormat === 'jpeg' ? 'jpg' : exportFormat;
      downloadBlob(blob, `${baseName}-color-replaced.${extension}`);
      setMessage({ text: `Exported ${dimensions.width} × ${dimensions.height}px image (${formatFileSize(blob.size)}).`, kind: 'success' });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : 'The edited image could not be exported.', kind: 'error' });
    } finally {
      setProcessing(false);
    }
  };

  const selectedColor: RgbColor | null = rules[0] ? rules[0].source : null;
  const canvasStyle = { width: zoom === 100 ? '100%' : `${zoom}%`, maxWidth: zoom === 100 ? '100%' : 'none' };

  return (
    <div className="image-color-replacer">
      {!file ? (
        <section className="image-color-replacer__upload">
          <div
            className={`image-color-replacer__dropzone${dragging ? ' image-color-replacer__dropzone--active' : ''}`}
            onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              const dropped = event.dataTransfer.files[0];
              if (dropped) void addFile(dropped);
            }}
          >
            <div className="image-color-replacer__upload-icon"><Upload size={28} /></div>
            <div><h2>Drop an image here</h2><p>PNG, JPG/JPEG or WebP · Maximum 30 MB · Maximum 40 megapixels</p></div>
            <button type="button" className="image-color-replacer__button image-color-replacer__button--primary" onClick={() => inputRef.current?.click()}>Browse files</button>
            <input ref={inputRef} className="image-color-replacer__file-input" type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" onChange={(event) => {
              const selected = event.target.files?.[0];
              if (selected) void addFile(selected);
              event.target.value = '';
            }} />
          </div>
        </section>
      ) : (
        <>
          {message && <div className={`image-color-replacer__message image-color-replacer__message--${message.kind}`} role="status">{message.text}</div>}
          <section className="image-color-replacer__workspace">
            <div className="image-color-replacer__toolbar">
              <div>
                {(['original', 'compare', 'edited'] as const).map((view) => (
                  <button type="button" key={view} className={previewView === view ? 'active' : ''} onClick={() => setPreviewView(view)}>
                    {view === 'original' ? 'Original' : view === 'edited' ? 'Edited' : 'Before & after'}
                  </button>
                ))}
              </div>
              <div>
                <button type="button" onClick={() => setZoom((value) => Math.max(50, value - 25))}>−</button>
                <button type="button" onClick={() => setZoom(100)}>Fit</button>
                <button type="button" onClick={() => setZoom((value) => Math.min(200, value + 25))}>+</button>
                <span>{zoom}%</span>
              </div>
            </div>
            <div className={`image-color-replacer__preview image-color-replacer__preview--${previewView}`}>
              {(previewView === 'original' || previewView === 'compare') && (
                <div className="image-color-replacer__canvas-panel">
                  <span>Original · {dimensions.width} × {dimensions.height}px</span>
                  <div className="image-color-replacer__canvas-scroll">
                    <div className="image-color-replacer__canvas-wrap" style={canvasStyle}>
                      <canvas ref={originalCanvasRef} onClick={sampleCanvas} aria-label="Original image. Click to sample a source color." />
                      {selectedMarker && selectedMarker.x >= 0 && (
                        <i
                          className="image-color-replacer__marker"
                          style={{
                            left: `${selectedMarker.x / Math.max(1, dimensions.width) * 100}%`,
                            top: `${selectedMarker.y / Math.max(1, dimensions.height) * 100}%`,
                            background: selectedColor ? rgbToHex(selectedColor) : '#fff',
                          }}
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}
              {(previewView === 'edited' || previewView === 'compare') && (
                <div className="image-color-replacer__canvas-panel">
                  <span>Edited</span>
                  <div className="image-color-replacer__canvas-scroll">
                    <div className="image-color-replacer__canvas-wrap" style={canvasStyle}>
                      <canvas ref={editedCanvasRef} aria-label="Edited image preview" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          <div className="image-color-replacer__layout">
            <section className="image-color-replacer__panel">
              <div className="image-color-replacer__panel-title">
                <h2>Replacement rules</h2>
                <button type="button" className="image-color-replacer__button" onClick={() => setRules((current) => [...current, {
                  id: crypto.randomUUID(),
                  source: { red: 0, green: 0, blue: 0 },
                  replacement: { red: 255, green: 255, blue: 255 },
                  tolerance: 18,
                  enabled: true,
                  connected: false,
                }])}><Plus size={14} /> Add rule</button>
              </div>
              {rules.map((rule, index) => (
                <ReplacementCard key={rule.id} rule={rule} index={index} onChange={updateRule} onRemove={() => setRules((current) => current.filter((item) => item.id !== rule.id))} />
              ))}
              {selectedColor && (
                <div className="image-color-replacer__selected">
                  <span className="image-color-replacer__selected-swatch" style={{ background: rgbToHex(selectedColor) }} />
                  <div><strong>{rgbToHex(selectedColor)}</strong><span>{formatRgb(selectedColor)}</span><span>{formatHsl(selectedColor)}</span></div>
                </div>
              )}
              <label className="image-color-replacer__range" htmlFor="replacement-opacity"><span>Replacement opacity</span><output>{opacity}%</output></label>
              <input id="replacement-opacity" type="range" min={0} max={100} value={opacity} onChange={(event) => setOpacity(Number(event.target.value))} />
              <div className="image-color-replacer__actions">
                <button type="button" className="image-color-replacer__button image-color-replacer__button--primary" onClick={renderPreview}><ImageIcon size={14} /> Apply preview</button>
                <button type="button" className="image-color-replacer__button" onClick={() => setRules((current) => current.map((rule) => ({ ...rule, tolerance: 18, connected: false })))}><RotateCcw size={14} /> Reset rules</button>
              </div>
            </section>

            <section className="image-color-replacer__panel">
              <h2>Export</h2>
              <div className="image-color-replacer__dimensions"><span>Output dimensions</span><strong>{dimensions.width} × {dimensions.height}px</strong></div>
              {outputSize !== null && <div className="image-color-replacer__dimensions"><span>Last file size</span><strong>{formatFileSize(outputSize)}</strong></div>}
              <label htmlFor="replacer-format">Format</label>
              <select id="replacer-format" value={exportFormat} onChange={(event) => setExportFormat(event.target.value as ReplacerExportFormat)}>
                <option value="png">PNG</option>
                {getSupportedExportFormats().includes('jpeg') && <option value="jpeg">JPG/JPEG</option>}
                {getSupportedExportFormats().includes('webp') && <option value="webp">WebP</option>}
              </select>
              {exportFormat !== 'png' && (
                <>
                  <label htmlFor="replacer-quality"><span>Quality</span><span>{quality}%</span></label>
                  <input id="replacer-quality" type="range" min={20} max={100} value={quality} onChange={(event) => setQuality(Number(event.target.value))} />
                </>
              )}
              {exportFormat === 'jpeg' && (
                <><label htmlFor="jpeg-bg">Transparent pixel background</label><input id="jpeg-bg" type="color" value={jpegBackground} onChange={(event) => setJpegBackground(event.target.value)} /></>
              )}
              <button type="button" className="image-color-replacer__download" onClick={() => void download()} disabled={processing}>
                {processing ? <LoaderCircle className="image-color-replacer__spin" size={16} /> : <Download size={16} />} {processing ? 'Preparing…' : 'Download edited image'}
              </button>
              <button type="button" className="image-color-replacer__reset-image" onClick={resetWorkspace}><Trash2 size={14} /> Remove image</button>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
