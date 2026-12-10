import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  Highlighter,
  Image as ImageIcon,
  LineChart,
  LoaderCircle,
  MousePointer2,
  PenLine,
  Plus,
  RectangleHorizontal,
  RotateCcw,
  RotateCw,
  Trash2,
  Type,
  Undo2,
  Redo2,
  Upload,
  ZoomIn,
  ZoomOut,
  X,
} from 'lucide-react';
import {
  MAX_PDF_SIZE,
  cloneSnapshot,
  exportEditedPdf,
  formatBytes,
  type EditorSnapshot,
  type PdfEdit,
  type TextAlign,
  type Point,
} from '../../../utils/pdfEditor';
import './pdf-editor.css';

GlobalWorkerOptions.workerSrc = workerUrl;

type Tool = 'select' | 'text' | 'highlight' | 'draw' | 'rectangle' | 'circle' | 'line' | 'arrow' | 'image';

interface DragState {
  id: string;
  startX: number;
  startY: number;
  originalX: number;
  originalY: number;
  snapshotTaken: boolean;
}

export default function PdfEditor() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<SVGSVGElement>(null);
  const requestRef = useRef(0);

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [sourceBytes, setSourceBytes] = useState<ArrayBuffer | null>(null);
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [pageOrder, setPageOrder] = useState<number[]>([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [rotations, setRotations] = useState<Record<number, number>>({});
  const [edits, setEdits] = useState<PdfEdit[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<Tool>('select');
  const [zoom, setZoom] = useState(1);
  const [fitMode, setFitMode] = useState<'none' | 'width' | 'page'>('width');
  const [viewportSize, setViewportSize] = useState({ width: 612, height: 792 });
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});
  const [past, setPast] = useState<EditorSnapshot[]>([]);
  const [future, setFuture] = useState<EditorSnapshot[]>([]);
  const [drawingDraft, setDrawingDraft] = useState<PdfEdit | null>(null);
  const [shapeDraft, setShapeDraft] = useState<PdfEdit | null>(null);
  const [actionStart, setActionStart] = useState<Point | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [exporting, setExporting] = useState(false);
  const [mobilePagesOpen, setMobilePagesOpen] = useState(true);

  const [textInput, setTextInput] = useState('Sample text');
  const [textSize, setTextSize] = useState(18);
  const [textColor, setTextColor] = useState('#111827');
  const [textFont, setTextFont] = useState<'Helvetica' | 'Times' | 'Courier'>('Helvetica');
  const [textAlign, setTextAlign] = useState<TextAlign>('left');
  const [highlightColor, setHighlightColor] = useState('#fde047');
  const [highlightOpacity, setHighlightOpacity] = useState(0.45);
  const [drawColor, setDrawColor] = useState('#ef4444');
  const [drawWidth, setDrawWidth] = useState(3);
  const [strokeColor, setStrokeColor] = useState('#2563eb');
  const [fillColor, setFillColor] = useState('#93c5fd');
  const [fillShape, setFillShape] = useState(false);
  const [shapeWidth, setShapeWidth] = useState(2);

  const makeSnapshot = useCallback((): EditorSnapshot =>
    cloneSnapshot({ edits, pageOrder, rotations }), [edits, pageOrder, rotations]);

  const pushHistory = useCallback(() => {
    setPast((items) => [...items.slice(-49), makeSnapshot()]);
    setFuture([]);
  }, [makeSnapshot]);

  const undo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setFuture((items) => [makeSnapshot(), ...items].slice(0, 50));
    setPast((items) => items.slice(0, -1));
    setEdits(cloneSnapshot(previous).edits);
    setPageOrder([...previous.pageOrder]);
    setRotations({ ...previous.rotations });
    setSelectedId(null);
  }, [past, makeSnapshot]);

  const redo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setPast((items) => [...items.slice(-49), makeSnapshot()]);
    setFuture((items) => items.slice(1));
    setEdits(cloneSnapshot(next).edits);
    setPageOrder([...next.pageOrder]);
    setRotations({ ...next.rotations });
    setSelectedId(null);
  }, [future, makeSnapshot]);

  const cleanupDocument = useCallback(() => {
    if (pdfDoc) void pdfDoc.cleanup();
  }, [pdfDoc]);

  useEffect(() => () => cleanupDocument(), [cleanupDocument]);

  const loadFile = useCallback(async (file: File) => {
    const requestId = ++requestRef.current;
    setError(null);
    setLoading(true);
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Unsupported file type. Please select a PDF document.');
      setLoading(false);
      return;
    }
    if (file.size === 0) {
      setError('The selected file is empty.');
      setLoading(false);
      return;
    }
    if (file.size > MAX_PDF_SIZE) {
      setError(`File exceeds the 50 MB limit (${formatBytes(file.size)}).`);
      setLoading(false);
      return;
    }
    const bytes = await file.arrayBuffer();
    const signature = String.fromCharCode(...new Uint8Array(bytes.slice(0, 5)));
    if (!signature.startsWith('%PDF')) {
      setError('The file is not a valid PDF. It may be corrupted or renamed.');
      setLoading(false);
      return;
    }
    try {
      const doc = await getDocument({ data: bytes.slice(0) }).promise;
      if (requestRef.current !== requestId) {
        await doc.cleanup();
        return;
      }
      if (doc.numPages === 0) throw new Error('The PDF has no pages.');
      if (pdfDoc) await pdfDoc.cleanup();
      setPdfDoc(doc);
      setSourceBytes(bytes);
      setFileName(file.name);
      setFileSize(file.size);
      setPageOrder(Array.from({ length: doc.numPages }, (_, index) => index));
      setCurrentPage(0);
      setRotations({});
      setEdits([]);
      setPast([]);
      setFuture([]);
      setSelectedId(null);
      setThumbnails({});
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Failed to open the PDF.';
      const lower = message.toLowerCase();
      setError(lower.includes('password') || lower.includes('encrypt')
        ? 'This PDF is password-protected or encrypted. Please upload an unlocked PDF.'
        : `Failed to load PDF: ${message}`);
    } finally {
      setLoading(false);
    }
  }, [pdfDoc]);

  useEffect(() => {
    if (!pdfDoc || pageOrder.length === 0) return;
    let cancelled = false;
    const renderThumbnails = async () => {
      for (let position = 0; position < pageOrder.length; position++) {
        if (cancelled) return;
        const originalIndex = pageOrder[position];
        try {
          const page = await pdfDoc.getPage(originalIndex + 1);
          const rotation = rotations[originalIndex] ?? 0;
          const viewport = page.getViewport({ scale: 0.18, rotation });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.floor(viewport.width));
          canvas.height = Math.max(1, Math.floor(viewport.height));
          const context = canvas.getContext('2d');
          if (context) {
            await page.render({ canvas, canvasContext: context, viewport }).promise;
            if (!cancelled) setThumbnails((items) => ({ ...items, [originalIndex]: canvas.toDataURL('image/jpeg', 0.72) }));
          }
          await page.cleanup();
        } catch {
          // Keep the remaining thumbnails usable even if one page fails.
        }
      }
    };
    void renderThumbnails();
    return () => { cancelled = true; };
  }, [pdfDoc, pageOrder, rotations]);

  useEffect(() => {
    if (!pdfDoc || pageOrder.length === 0) return;
    let cancelled = false;
    const renderPage = async () => {
      const originalIndex = pageOrder[currentPage];
      const page = await pdfDoc.getPage(originalIndex + 1);
      const baseViewport = page.getViewport({ scale: 1, rotation: 0 });
      const rotation = rotations[originalIndex] ?? 0;
      let scale = zoom;
      if (fitMode === 'width' && workspaceRef.current) {
        const available = Math.max(240, workspaceRef.current.clientWidth - 80);
        scale = available / (rotation === 90 || rotation === 270 ? baseViewport.height : baseViewport.width);
      } else if (fitMode === 'page' && workspaceRef.current) {
        const availableWidth = Math.max(240, workspaceRef.current.clientWidth - 80);
        const availableHeight = Math.max(320, workspaceRef.current.clientHeight - 80);
        const rotatedWidth = rotation === 90 || rotation === 270 ? baseViewport.height : baseViewport.width;
        const rotatedHeight = rotation === 90 || rotation === 270 ? baseViewport.width : baseViewport.height;
        scale = Math.min(availableWidth / rotatedWidth, availableHeight / rotatedHeight);
      }
      const viewport = page.getViewport({ scale, rotation });
      setViewportSize({ width: viewport.width, height: viewport.height });
      const canvas = canvasRef.current;
      if (!canvas) return;
      const context = canvas.getContext('2d');
      if (!context) return;
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      if (!cancelled) await page.cleanup();
    };
    void renderPage();
    return () => { cancelled = true; };
  }, [pdfDoc, pageOrder, currentPage, rotations, zoom, fitMode]);

  const pointerPosition = (event: ReactPointerEvent<SVGSVGElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
    };
  };

  const originalIndex = pageOrder[currentPage] ?? 0;

  const addEdit = (edit: PdfEdit) => {
    pushHistory();
    setEdits((items) => [...items, edit]);
    setSelectedId(edit.id);
  };

  const handlePointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (activeTool === 'select') return;
    const point = pointerPosition(event);
    const id = crypto.randomUUID();
    setActionStart(point);
    if (activeTool === 'text') {
      addEdit({
        id,
        pageIndex: originalIndex,
        type: 'text',
        x: point.x,
        y: point.y,
        width: 0.28,
        height: 0.06,
        text: textInput,
        fontSize: textSize,
        color: textColor,
        font: textFont,
        align: textAlign,
      });
      setActiveTool('select');
      return;
    }
    if (activeTool === 'image') {
      imageInputRef.current?.click();
      setActionStart(point);
      return;
    }
    pushHistory();
    if (activeTool === 'highlight') {
      setShapeDraft({
        id, pageIndex: originalIndex, type: 'highlight',
        x: point.x, y: point.y, width: 0, height: 0,
        color: highlightColor, opacity: highlightOpacity,
      });
    } else if (activeTool === 'draw') {
      setDrawingDraft({
        id, pageIndex: originalIndex, type: 'drawing',
        points: [point], color: drawColor, width: drawWidth,
      });
    } else {
      setShapeDraft({
        id, pageIndex: originalIndex, type: 'shape',
        kind: activeTool,
        x: point.x, y: point.y, width: 0, height: 0,
        strokeColor, fillColor, fill: fillShape, strokeWidth: shapeWidth,
      });
    }
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (dragState) {
      const rect = event.currentTarget.getBoundingClientRect();
      const dx = (event.clientX - dragState.startX) / rect.width;
      const dy = (event.clientY - dragState.startY) / rect.height;
      setEdits((items) => items.map((edit) => {
        if (edit.id !== dragState.id) return edit;
        if (edit.type === 'drawing') {
          return { ...edit, points: edit.points.map((point) => ({ x: point.x + dx, y: point.y + dy })) };
        }
        if (edit.type === 'text' || edit.type === 'highlight' || edit.type === 'shape' || edit.type === 'image') {
          return { ...edit, x: Math.max(0, Math.min(1 - edit.width, dragState.originalX + dx)), y: Math.max(0, Math.min(1 - edit.height, dragState.originalY + dy)) };
        }
        return edit;
      }));
      return;
    }
    if (!actionStart) return;
    const point = pointerPosition(event);
    if (drawingDraft?.type === 'drawing') {
      setDrawingDraft({ ...drawingDraft, points: [...drawingDraft.points, point] });
    } else if (shapeDraft) {
      if (shapeDraft.type === 'highlight') {
        setShapeDraft({
          ...shapeDraft,
          x: Math.min(actionStart.x, point.x),
          y: Math.min(actionStart.y, point.y),
          width: Math.abs(point.x - actionStart.x),
          height: Math.abs(point.y - actionStart.y),
        });
      } else if (shapeDraft.type === 'shape') {
        setShapeDraft({
          ...shapeDraft,
          x: Math.min(actionStart.x, point.x),
          y: Math.min(actionStart.y, point.y),
          width: Math.abs(point.x - actionStart.x),
          height: Math.abs(point.y - actionStart.y),
        });
      }
    }
  };

  const handlePointerUp = () => {
    if (dragState) {
      setDragState(null);
      return;
    }
    if (drawingDraft?.type === 'drawing' && drawingDraft.points.length > 1) {
      setEdits((items) => [...items, drawingDraft]);
      setSelectedId(drawingDraft.id);
      setDrawingDraft(null);
    } else if (shapeDraft && (shapeDraft.type === 'highlight' || shapeDraft.type === 'shape')) {
      if (shapeDraft.width > 0.002 || shapeDraft.height > 0.002) {
        setEdits((items) => [...items, shapeDraft]);
        setSelectedId(shapeDraft.id);
      }
      setShapeDraft(null);
    }
    setActionStart(null);
  };

  const startObjectDrag = (event: ReactPointerEvent<SVGElement>, edit: PdfEdit) => {
    event.stopPropagation();
    setSelectedId(edit.id);
    if (activeTool !== 'select') return;
    if ('x' in edit && 'y' in edit) {
      const rect = overlayRef.current?.getBoundingClientRect();
      if (!rect) return;
      pushHistory();
      setDragState({
        id: edit.id,
        startX: event.clientX,
        startY: event.clientY,
        originalX: edit.x,
        originalY: edit.y,
        snapshotTaken: true,
      });
    }
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    pushHistory();
    setEdits((items) => items.filter((edit) => edit.id !== selectedId));
    setSelectedId(null);
  };

  const updateSelected = (updater: (edit: PdfEdit) => PdfEdit) => {
    if (!selectedId) return;
    pushHistory();
    setEdits((items) => items.map((edit) => edit.id === selectedId ? updater(edit) : edit));
  };

  const rotatePage = (delta: number) => {
    pushHistory();
    setRotations((items) => ({
      ...items,
      [originalIndex]: ((items[originalIndex] ?? 0) + delta + 360) % 360,
    }));
  };

  const deletePage = () => {
    if (pageOrder.length <= 1) {
      setError('A PDF must contain at least one page.');
      return;
    }
    if (!window.confirm(`Delete page ${currentPage + 1}? This can be undone.`)) return;
    pushHistory();
    setPageOrder((items) => items.filter((_, index) => index !== currentPage));
    setEdits((items) => items.filter((edit) => edit.pageIndex !== originalIndex));
    setCurrentPage((page) => Math.max(0, Math.min(page, pageOrder.length - 2)));
  };

  const reorderPage = (fromPosition: number, toPosition: number) => {
    if (fromPosition === toPosition) return;
    pushHistory();
    setPageOrder((items) => {
      const next = [...items];
      const [moved] = next.splice(fromPosition, 1);
      next.splice(toPosition, 0, moved);
      return next;
    });
  };

  const handleDropThumbnail = (event: DragEvent<HTMLDivElement>, toPosition: number) => {
    event.preventDefault();
    const fromPosition = Number(event.dataTransfer.getData('text/plain'));
    if (Number.isFinite(fromPosition)) reorderPage(fromPosition, toPosition);
  };

  const handleImageFile = async (file: File) => {
    if (!['image/png', 'image/jpeg'].includes(file.type) && !/\.(png|jpe?g)$/i.test(file.name)) {
      setError('Please choose a PNG or JPG image.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('The image exceeds the 15 MB limit.');
      return;
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read image.'));
      reader.readAsDataURL(file);
    }).catch((caught) => {
      setError(caught instanceof Error ? caught.message : 'Failed to read image.');
      return null;
    });
    if (!dataUrl) return;
    const point = actionStart ?? { x: 0.35, y: 0.35 };
    addEdit({
      id: crypto.randomUUID(),
      pageIndex: originalIndex,
      type: 'image',
      x: point.x,
      y: point.y,
      width: 0.22,
      height: 0.16,
      dataUrl,
      mimeType: file.type === 'image/png' ? 'image/png' : 'image/jpeg',
    });
    setActiveTool('select');
  };

  const downloadPdf = async () => {
    if (!sourceBytes) return;
    setExporting(true);
    setError(null);
    try {
      const bytes = await exportEditedPdf(sourceBytes, pageOrder, rotations, edits);
      const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const baseName = fileName.replace(/\.pdf$/i, '') || 'document';
      link.href = url;
      link.download = `${baseName}-edited.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (caught) {
      setError(caught instanceof Error ? `Export failed: ${caught.message}` : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };


  const pageEdits = edits.filter((edit) => edit.pageIndex === originalIndex);
  const draftEdit = drawingDraft ?? shapeDraft;

  const selectedEdit = selectedId ? edits.find((edit) => edit.id === selectedId) : undefined;

  return (
    <div className="pdf-editor">
      {!pdfDoc ? (
        <section
          className={`pdf-editor__upload${dragOver ? ' pdf-editor__upload--active' : ''}`}
          onDragEnter={(event) => { event.preventDefault(); setDragOver(true); }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragOver(false);
            const file = event.dataTransfer.files[0];
            if (file) void loadFile(file);
          }}
          role="region"
          aria-label="PDF upload"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="pdf-editor__file-input"
            onChange={(event: ChangeEvent<HTMLInputElement>) => {
              const file = event.target.files?.[0];
              if (file) void loadFile(file);
              event.target.value = '';
            }}
          />
          <div className="pdf-editor__upload-icon">
            {loading ? <LoaderCircle className="pdf-editor__spinner" size={34} /> : <Upload size={34} />}
          </div>
          <h2>{loading ? 'Opening PDF...' : 'Upload a PDF document'}</h2>
          <p>Drag and drop a PDF here, or browse your computer.</p>
          <button type="button" className="pdf-editor__primary-button" onClick={() => fileInputRef.current?.click()} disabled={loading}>
            <Plus size={17} /> Browse PDF
          </button>
          <span className="pdf-editor__privacy">PDF only · 50 MB maximum · Processed locally</span>
        </section>
      ) : (
        <>
          <header className="pdf-editor__topbar">
            <div className="pdf-editor__document-name">
              <strong>{fileName}</strong>
              <span>{pageOrder.length} pages · {formatBytes(fileSize)}</span>
            </div>
            <div className="pdf-editor__top-actions">
              <button type="button" className="pdf-editor__icon-button" onClick={undo} disabled={past.length === 0} aria-label="Undo" title="Undo"><Undo2 size={18} /></button>
              <button type="button" className="pdf-editor__icon-button" onClick={redo} disabled={future.length === 0} aria-label="Redo" title="Redo"><Redo2 size={18} /></button>
              <button type="button" className="pdf-editor__icon-button" onClick={() => { setFitMode('none'); setZoom((value) => Math.max(0.5, value - 0.15)); }} aria-label="Zoom out" title="Zoom out"><ZoomOut size={18} /></button>
              <span className="pdf-editor__zoom-value">{Math.round(zoom * 100)}%</span>
              <button type="button" className="pdf-editor__icon-button" onClick={() => { setFitMode('none'); setZoom((value) => Math.min(3, value + 0.15)); }} aria-label="Zoom in" title="Zoom in"><ZoomIn size={18} /></button>
              <button type="button" className="pdf-editor__icon-button" onClick={() => setFitMode('width')} aria-label="Fit width" title="Fit width"><ArrowRight size={18} /></button>
              <button type="button" className="pdf-editor__icon-button" onClick={() => setFitMode('page')} aria-label="Fit page" title="Fit page"><RectangleHorizontal size={18} /></button>
              <button type="button" className="pdf-editor__download" onClick={downloadPdf} disabled={exporting}>
                {exporting ? <LoaderCircle size={17} className="pdf-editor__spinner" /> : <Download size={17} />}
                Download
              </button>
            </div>
          </header>

          <div className="pdf-editor__toolbar" role="toolbar" aria-label="PDF editing tools">
            {([
              ['select', 'Select', <MousePointer2 key="select-icon" size={18} />],
              ['text', 'Text', <Type key="text-icon" size={18} />],
              ['highlight', 'Highlight', <Highlighter key="highlight-icon" size={18} />],
              ['draw', 'Draw', <PenLine key="draw-icon" size={18} />],
              ['rectangle', 'Rectangle', <RectangleHorizontal key="rectangle-icon" size={18} />],
              ['circle', 'Circle', <Circle key="circle-icon" size={18} />],
              ['line', 'Line', <LineChart key="line-icon" size={18} />],
              ['arrow', 'Arrow', <ArrowUp key="arrow-icon" size={18} />],
              ['image', 'Image', <ImageIcon key="image-icon" size={18} />],
            ] as [Tool, string, ReactNode][]).map(([tool, label, icon]) => (
              <button key={tool} type="button" className={activeTool === tool ? 'active' : ''} onClick={() => setActiveTool(tool)} title={label} aria-label={label}>
                {icon}<span>{label}</span>
              </button>
            ))}
            <button type="button" className="pdf-editor__delete-tool" onClick={deleteSelected} disabled={!selectedId} title="Delete selected"><Trash2 size={18} /><span>Delete</span></button>
          </div>

          <div className="pdf-editor__contextbar">
            {activeTool === 'text' && (
              <>
                <input aria-label="Text" value={textInput} onChange={(event) => setTextInput(event.target.value)} />
                <select aria-label="Font" value={textFont} onChange={(event) => setTextFont(event.target.value as typeof textFont)}>
                  <option value="Helvetica">Helvetica</option><option value="Times">Times</option><option value="Courier">Courier</option>
                </select>
                <input aria-label="Font size" type="number" min="6" max="72" value={textSize} onChange={(event) => setTextSize(Number(event.target.value))} />
                <input aria-label="Text color" type="color" value={textColor} onChange={(event) => setTextColor(event.target.value)} />
                <select aria-label="Text alignment" value={textAlign} onChange={(event) => setTextAlign(event.target.value as TextAlign)}>
                  <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
                </select>
              </>
            )}
            {activeTool === 'highlight' && (
              <>
                <input aria-label="Highlight color" type="color" value={highlightColor} onChange={(event) => setHighlightColor(event.target.value)} />
                <label>Opacity <input aria-label="Highlight opacity" type="range" min="0.1" max="1" step="0.05" value={highlightOpacity} onChange={(event) => setHighlightOpacity(Number(event.target.value))} /></label>
              </>
            )}
            {activeTool === 'draw' && (
              <>
                <input aria-label="Drawing color" type="color" value={drawColor} onChange={(event) => setDrawColor(event.target.value)} />
                <label>Stroke <input aria-label="Stroke width" type="range" min="1" max="12" value={drawWidth} onChange={(event) => setDrawWidth(Number(event.target.value))} /></label>
              </>
            )}
            {['rectangle', 'circle', 'line', 'arrow'].includes(activeTool) && (
              <>
                <input aria-label="Stroke color" type="color" value={strokeColor} onChange={(event) => setStrokeColor(event.target.value)} />
                {['rectangle', 'circle'].includes(activeTool) && (
                  <>
                    <label><input type="checkbox" checked={fillShape} onChange={(event) => setFillShape(event.target.checked)} /> Fill</label>
                    <input aria-label="Fill color" type="color" value={fillColor} onChange={(event) => setFillColor(event.target.value)} />
                  </>
                )}
                <label>Width <input aria-label="Shape stroke width" type="range" min="1" max="12" value={shapeWidth} onChange={(event) => setShapeWidth(Number(event.target.value))} /></label>
              </>
            )}
            {selectedEdit?.type === 'text' && (
              <>
                <span>Selected text</span>
                <input aria-label="Edit selected text" value={selectedEdit.text} onChange={(event) => updateSelected((edit) => edit.type === 'text' ? { ...edit, text: event.target.value } : edit)} />
                <input aria-label="Selected text font size" type="number" min="6" max="72" value={selectedEdit.fontSize} onChange={(event) => updateSelected((edit) => edit.type === 'text' ? { ...edit, fontSize: Number(event.target.value) } : edit)} />
                <input aria-label="Selected text color" type="color" value={selectedEdit.color} onChange={(event) => updateSelected((edit) => edit.type === 'text' ? { ...edit, color: event.target.value } : edit)} />
              </>
            )}
          </div>

          {error && <div className="pdf-editor__error" role="alert"><span>{error}</span><button type="button" onClick={() => setError(null)} aria-label="Dismiss"><X size={16} /></button></div>}

          <div className="pdf-editor__body">
            <aside className={`pdf-editor__pages${mobilePagesOpen ? ' pdf-editor__pages--open' : ''}`}>
              <div className="pdf-editor__pages-header">
                <strong>Pages</strong>
                <button type="button" onClick={() => setMobilePagesOpen(false)} aria-label="Close pages"><ChevronLeft size={17} /></button>
              </div>
              <div className="pdf-editor__page-list">
                {pageOrder.map((original, position) => (
                  <div
                    role="button"
                    tabIndex={0}
                    key={`${original}-${position}`}
                    className={`pdf-editor__thumb${position === currentPage ? ' active' : ''}`}
                    onClick={() => setCurrentPage(position)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') setCurrentPage(position);
                    }}
                    draggable
                    onDragStart={(event) => event.dataTransfer.setData('text/plain', String(position))}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => handleDropThumbnail(event, position)}
                  >
                    {thumbnails[original] ? <img src={thumbnails[original]} alt={`Page ${position + 1}`} /> : <div className="pdf-editor__thumb-placeholder">{position + 1}</div>}
                    <span>{position + 1}</span>
                    <span className="pdf-editor__thumb-actions">
                      <button type="button" onClick={(event) => { event.stopPropagation(); setCurrentPage(position); rotatePageFor(original, -90); }} aria-label={`Rotate page ${position + 1} left`}><RotateCcw size={13} /></button>
                      <button type="button" onClick={(event) => { event.stopPropagation(); setCurrentPage(position); rotatePageFor(original, 90); }} aria-label={`Rotate page ${position + 1} right`}><RotateCw size={13} /></button>
                    </span>
                  </div>
                ))}
              </div>
              <div className="pdf-editor__page-actions">
                <button type="button" onClick={() => rotatePage(-90)}><RotateCcw size={16} /> Left</button>
                <button type="button" onClick={() => rotatePage(90)}><RotateCw size={16} /> Right</button>
                <button type="button" onClick={deletePage} disabled={pageOrder.length <= 1}><Trash2 size={16} /> Delete</button>
              </div>
            </aside>

            <button type="button" className="pdf-editor__mobile-pages" onClick={() => setMobilePagesOpen(true)} aria-label="Open pages"><ChevronRight size={18} /></button>

            <main className="pdf-editor__workspace" ref={workspaceRef}>
              <div className="pdf-editor__page-navigation">
                <button type="button" onClick={() => setCurrentPage((page) => Math.max(0, page - 1))} disabled={currentPage === 0}><ChevronLeft size={17} /></button>
                <span>Page <strong>{currentPage + 1}</strong> of {pageOrder.length}</span>
                <button type="button" onClick={() => setCurrentPage((page) => Math.min(pageOrder.length - 1, page + 1))} disabled={currentPage >= pageOrder.length - 1}><ChevronRight size={17} /></button>
              </div>
              <div className="pdf-editor__canvas-shell" style={{ width: viewportSize.width, height: viewportSize.height }}>
                <canvas ref={canvasRef} className="pdf-editor__canvas" />
                <svg
                  ref={overlayRef}
                  className="pdf-editor__overlay"
                  width={viewportSize.width}
                  height={viewportSize.height}
                  viewBox={`0 0 ${viewportSize.width} ${viewportSize.height}`}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                >
                  {[...pageEdits, ...(draftEdit ? [draftEdit] : [])].map((edit) => {
                    const isSelected = edit.id === selectedId;
                    const common = { onPointerDown: (event: ReactPointerEvent<SVGElement>) => startObjectDrag(event, edit), className: `pdf-editor__edit${isSelected ? ' selected' : ''}` };
                    if (edit.type === 'text') {
                      return (
                        <text key={edit.id} {...common} x={edit.x * viewportSize.width} y={(edit.y + edit.height * 0.72) * viewportSize.height} fill={edit.color} fontSize={edit.fontSize * (viewportSize.width / 612)} fontFamily={edit.font === 'Times' ? 'serif' : edit.font === 'Courier' ? 'monospace' : 'sans-serif'} textAnchor={edit.align === 'center' ? 'middle' : edit.align === 'right' ? 'end' : 'start'} style={{ cursor: activeTool === 'select' ? 'move' : 'default' }}>
                          {edit.text}
                        </text>
                      );
                    }
                    if (edit.type === 'highlight') {
                      return <rect key={edit.id} {...common} x={edit.x * viewportSize.width} y={edit.y * viewportSize.height} width={edit.width * viewportSize.width} height={edit.height * viewportSize.height} fill={edit.color} opacity={edit.opacity} />;
                    }
                    if (edit.type === 'drawing') {
                      return <polyline key={edit.id} {...common} points={edit.points.map((point) => `${point.x * viewportSize.width},${point.y * viewportSize.height}`).join(' ')} fill="none" stroke={edit.color} strokeWidth={edit.width} strokeLinecap="round" strokeLinejoin="round" />;
                    }
                    if (edit.type === 'shape') {
                      const x = edit.x * viewportSize.width;
                      const y = edit.y * viewportSize.height;
                      const width = edit.width * viewportSize.width;
                      const height = edit.height * viewportSize.height;
                      const props = {
                        stroke: edit.strokeColor,
                        strokeWidth: edit.strokeWidth,
                        fill: edit.fill ? edit.fillColor : 'none',
                        ...common,
                      };
                      if (edit.kind === 'rectangle') return <rect key={edit.id} {...props} x={x} y={y} width={width} height={height} />;
                      if (edit.kind === 'circle') return <ellipse key={edit.id} {...props} cx={x + width / 2} cy={y + height / 2} rx={Math.abs(width / 2)} ry={Math.abs(height / 2)} />;
                      if (edit.kind === 'arrow') {
                        const endX = x + width;
                        const endY = y + height;
                        const size = Math.max(8, edit.strokeWidth * 4);
                        return <g key={edit.id} {...common}><line x1={x} y1={y} x2={endX} y2={endY} stroke={edit.strokeColor} strokeWidth={edit.strokeWidth} /><path d={`M ${endX} ${endY} L ${endX - size} ${endY - size * 0.45} L ${endX - size * 0.45} ${endY - size}`} fill={edit.strokeColor} /></g>;
                      }
                      return <line key={edit.id} {...props} x1={x} y1={y} x2={x + width} y2={y + height} />;
                    }
                    if (edit.type === 'image') {
                      return <image key={edit.id} {...common} href={edit.dataUrl} x={edit.x * viewportSize.width} y={edit.y * viewportSize.height} width={edit.width * viewportSize.width} height={edit.height * viewportSize.height} preserveAspectRatio="none" />;
                    }
                    return null;
                  })}
                </svg>
              </div>
            </main>
          </div>

          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,.png,.jpg,.jpeg"
            className="pdf-editor__file-input"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void handleImageFile(file);
              event.target.value = '';
            }}
          />
        </>
      )}
    </div>
  );

  function rotatePageFor(index: number, delta: number) {
    pushHistory();
    setRotations((items) => ({
      ...items,
      [index]: ((items[index] ?? 0) + delta + 360) % 360,
    }));
  }
}
