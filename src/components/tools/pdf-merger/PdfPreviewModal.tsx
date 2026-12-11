import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  FileText,
  LoaderCircle,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { formatBytes, openPdfForPreview } from '../../../utils/pdfMerger';

interface PdfPreviewModalProps {
  name: string;
  size: number;
  pageCount: number;
  bytes: Uint8Array;
  onClose: () => void;
}

export default function PdfPreviewModal({ name, size, pageCount, bytes, onClose }: PdfPreviewModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [containerWidth, setContainerWidth] = useState(0);
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    let loaded: PDFDocumentProxy | null = null;
    setLoading(true);
    setError(null);

    openPdfForPreview(bytes)
      .then((pdf) => {
        loaded = pdf;
        if (cancelled) {
          void pdf.cleanup();
          return;
        }
        setDocument(pdf);
        setPageNumber(1);
      })
      .catch((caught) => {
        if (cancelled) return;
        setError(caught instanceof Error ? caught.message : 'The PDF preview could not be opened.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      setDocument(null);
      if (loaded) void loaded.cleanup();
    };
  }, [bytes]);

  useEffect(() => {
    const updateWidth = () => {
      const shell = shellRef.current;
      if (shell) setContainerWidth(shell.clientWidth);
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, [document, loading]);

  useEffect(() => {
    if (!document) return;
    let cancelled = false;

    const renderPage = async () => {
      setRendering(true);
      try {
        const page = await document.getPage(pageNumber);
        const base = page.getViewport({ scale: 1 });
        const available = Math.max(220, Math.min(containerWidth || 720, 900) - 24);
        const fitScale = available / base.width;
        const scale = Math.max(0.15, Math.min(3, fitScale * zoom));
        const viewport = page.getViewport({ scale });

        const canvas = canvasRef.current;
        const context = canvas?.getContext('2d');
        if (!canvas || !context) {
          await page.cleanup();
          throw new Error('This browser cannot render PDF previews.');
        }

        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        await page.render({ canvas, canvasContext: context, viewport }).promise;
        if (!cancelled) await page.cleanup();
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : 'This page could not be rendered.');
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    };

    void renderPage();
    return () => {
      cancelled = true;
    };
  }, [document, pageNumber, zoom, containerWidth]);

  const goToPage = useCallback(
    (page: number) => setPageNumber(Math.max(1, Math.min(pageCount, page))),
    [pageCount]
  );

  return (
    <div
      className="pdf-merger__modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="pdf-merger__modal" role="dialog" aria-modal="true" aria-labelledby="pdf-merger-preview-title">
        <header className="pdf-merger__modal-header">
          <div className="pdf-merger__modal-title">
            <FileText size={18} />
            <div>
              <h2 id="pdf-merger-preview-title">Preview</h2>
              <p title={name}>{name}</p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="pdf-merger__icon-button"
            onClick={onClose}
            aria-label="Close preview"
          >
            <X size={18} />
          </button>
        </header>

        <div className="pdf-merger__modal-meta">
          <span>PDF</span>
          <span>{formatBytes(size)}</span>
          <span>{pageCount} page{pageCount === 1 ? '' : 's'}</span>
        </div>

        <div className="pdf-merger__modal-toolbar">
          <div className="pdf-merger__modal-nav">
            <button
              type="button"
              className="pdf-merger__icon-button"
              onClick={() => goToPage(pageNumber - 1)}
              disabled={pageNumber <= 1}
              aria-label="Previous page"
            >
              <ChevronLeft size={18} />
            </button>
            <label className="pdf-merger__page-jump">
              <span>Page</span>
              <input
                type="number"
                min={1}
                max={pageCount}
                value={pageNumber}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  if (Number.isFinite(next) && next >= 1) goToPage(next);
                }}
                aria-label="Go to page"
              />
              <span>of {pageCount}</span>
            </label>
            <button
              type="button"
              className="pdf-merger__icon-button"
              onClick={() => goToPage(pageNumber + 1)}
              disabled={pageNumber >= pageCount}
              aria-label="Next page"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="pdf-merger__modal-zoom">
            <button
              type="button"
              className="pdf-merger__icon-button"
              onClick={() => setZoom((value) => Math.max(0.5, Number((value - 0.25).toFixed(2))))}
              disabled={zoom <= 0.5}
              aria-label="Zoom out"
            >
              <ZoomOut size={17} />
            </button>
            <span aria-live="polite">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              className="pdf-merger__icon-button"
              onClick={() => setZoom((value) => Math.min(2.5, Number((value + 0.25).toFixed(2))))}
              disabled={zoom >= 2.5}
              aria-label="Zoom in"
            >
              <ZoomIn size={17} />
            </button>
            <button type="button" className="pdf-merger__button pdf-merger__button--ghost" onClick={() => setZoom(1)}>
              Reset
            </button>
          </div>
        </div>

        <div className="pdf-merger__modal-canvas-shell" ref={shellRef}>
          {loading && (
            <div className="pdf-merger__modal-status">
              <LoaderCircle size={28} className="pdf-merger__spinner" />
              <span>Opening PDF…</span>
            </div>
          )}
          {!loading && error && (
            <div className="pdf-merger__modal-status pdf-merger__modal-status--error">
              <AlertCircle size={26} />
              <span>{error}</span>
            </div>
          )}
          {!loading && !error && (
            <div className="pdf-merger__preview-canvas-wrap">
              {rendering && (
                <div className="pdf-merger__preview-loading" aria-hidden="true">
                  <LoaderCircle size={20} className="pdf-merger__spinner" />
                </div>
              )}
              <canvas ref={canvasRef} className="pdf-merger__preview-canvas" aria-label={`Page ${pageNumber} preview`} />
            </div>
          )}
        </div>

        <footer className="pdf-merger__modal-footer">
          <span>{Math.round(zoom * 100)}% zoom · Page {pageNumber} of {pageCount}</span>
          <button type="button" className="pdf-merger__button pdf-merger__button--secondary" onClick={onClose}>
            Close preview
          </button>
        </footer>
      </div>
    </div>
  );
}
