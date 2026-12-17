import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  LoaderCircle,
  Plus,
  Scissors,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_PREFIX,
  formatBytes,
  parsePageRange,
  renderPdfPageThumbnail,
  sanitizeFilename,
  splitPdf,
  validatePdfFile,
} from '../../../utils/pdfSplitter';
import './pdf-splitter.css';

interface PageThumbnail {
  index: number; // 0-based page index
  thumbnail: string | null;
  loading: boolean;
  error: string | null;
}

export default function PdfSplitter() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [doc, setDoc] = useState<{
    file: File;
    bytes: Uint8Array;
    name: string;
    size: number;
    pageCount: number;
    thumbnail: string | null;
  } | null>(null);
  const [pageThumbnails, setPageThumbnails] = useState<PageThumbnail[]>([]);
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());
  const [errors, setErrors] = useState<string[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState<{ message: string; percentage: number } | null>(null);
  const [method, setMethod] = useState<'extract-selected' | 'split-all' | 'split-ranges' | 'split-groups'>(
    'extract-selected'
  );
  const [pageRangeInput, setPageRangeInput] = useState('');
  const [pagesPerGroup, setPagesPerGroup] = useState(1);
  const [outputPrefix, setOutputPrefix] = useState(DEFAULT_PREFIX);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [result, setResult] = useState<{
    outputs: Array<{ filename: string; pageCount: number; size: number; pageRangeDesc: string }>;
    totalPages: number;
    sourcePageCount: number;
    zipUrl: string;
  } | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    return () => {
      if (result?.zipUrl) URL.revokeObjectURL(result.zipUrl);
    };
  }, [result]);

  const clearAll = useCallback(() => {
    if (result?.zipUrl) URL.revokeObjectURL(result.zipUrl);
    setDoc(null);
    setPageThumbnails([]);
    setSelectedPages(new Set());
    setErrors([]);
    setResult(null);
    setProgress(null);
    setPreviewId(null);
    setOutputPrefix(DEFAULT_PREFIX);
    setMethod('extract-selected');
    setPageRangeInput('');
    setPagesPerGroup(1);
    if (previewCanvasRef.current) {
      previewCanvasRef.current = null;
    }
  }, [result]);

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    void addFiles(Array.from(event.target.files ?? []));
    event.target.value = '';
  };

  const addFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setLoadingFiles(true);
    setErrors([]);
    clearAll();

    const file = files[0];
    try {
      const validated = await validatePdfFile(file);
      if (!validated.valid) {
        setErrors([validated.error ?? `'${file.name}' could not be opened.`]);
        setLoadingFiles(false);
        return;
      }

      const ab = await file.arrayBuffer();
      const bytes = new Uint8Array(ab);
      const thumbnail = await renderPdfPageThumbnail(bytes, 1);

      setDoc({
        file,
        bytes,
        name: file.name,
        size: file.size,
        pageCount: validated.pageCount!,
        thumbnail,
      });
      setPageThumbnails(
        Array.from({ length: validated.pageCount! }, (_, i) => ({
          index: i,
          thumbnail: null,
          loading: true,
          error: null,
        }))
      );
      setSelectedPages(new Set([0]));

      // Render thumbnails sequentially
      for (let i = 1; i < validated.pageCount!; i++) {
        const thumbData = await renderPdfPageThumbnail(bytes, i + 1);
        setPageThumbnails((current) =>
          current.map((t) =>
            t.index === i ? { ...t, thumbnail: thumbData, loading: false } : t
          )
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      setPageThumbnails((current) =>
        current.map((t) => (t.index === 0 ? { ...t, loading: false } : t))
      );
    } catch (caught: any) {
      setErrors([caught instanceof Error ? caught.message : `'${file.name}' could not be opened.`]);
    } finally {
      setLoadingFiles(false);
    }
  };

  const removeDoc = useCallback(() => {
    clearAll();
    setPageThumbnails([]);
    setSelectedPages(new Set());
    setMethod('extract-selected');
    setPageRangeInput('');
    setPagesPerGroup(1);
    setOutputPrefix(DEFAULT_PREFIX);
  }, [clearAll]);

  const togglePageSelection = (pageIndex: number) => {
    setSelectedPages((current) => {
      const next = new Set(current);
      if (next.has(pageIndex)) next.delete(pageIndex);
      else next.add(pageIndex);
      return next;
    });
  };

  const selectAllPages = () => {
    if (!doc) return;
    setSelectedPages(new Set(Array.from({ length: doc.pageCount }, (_, i) => i)));
  };

  const clearSelection = () => setSelectedPages(new Set());

  const pageRangeResult = useMemo(() => {
    if (!doc) return { pages: [], error: null };
    return parsePageRange(pageRangeInput, doc.pageCount);
  }, [doc, pageRangeInput]);

  const targetPageIndices = useMemo((): number[][] => {
    if (!doc) return [];
    switch (method) {
      case 'extract-selected': {
        const arr = Array.from(selectedPages).sort((a, b) => a - b);
        return arr.length > 0 ? [arr] : [];
      }
      case 'split-all':
        return Array.from({ length: doc.pageCount }, (_, i) => [i]);
      case 'split-ranges': {
        if (!pageRangeInput) return [];
        const parsed = parsePageRange(pageRangeInput, doc.pageCount);
        return parsed.pages.length > 0 ? [parsed.pages] : [];
      }
      case 'split-groups': {
        const ppf = Math.max(1, pagesPerGroup);
        const groups: number[][] = [];
        for (let g = 0; g < doc.pageCount; g += ppf) {
          groups.push(
            Array.from({ length: Math.min(ppf, doc.pageCount - g) }, (_, i) => g + i)
          );
        }
        return groups;
      }
      default:
        return [];
    }
  }, [doc, method, selectedPages, pageRangeInput, pagesPerGroup]);

  const validationError = useMemo((): string | null => {
    if (!doc) return 'No PDF uploaded.';
    if (targetPageIndices.length === 0) return 'No pages selected for splitting.';
    if (method === 'split-ranges' && pageRangeResult.error) {
      return pageRangeResult.error;
    }
    if (method === 'split-groups' && (pagesPerGroup ?? 0) < 1) {
      return 'Pages per file must be at least 1.';
    }
    return null;
  }, [doc, method, targetPageIndices, pageRangeResult, pagesPerGroup]);

  const runSplit = async () => {
    if (validationError) {
      setErrors([validationError]);
      return;
    }
    if (!doc) return;

    setErrors([]);
    setResult(null);
    setProgress(null);
    setProcessing(true);

    try {
      const selectedIndices = Array.from(selectedPages).sort((a, b) => a - b);
      const { outputs, zipBlob } = await splitPdf(doc.bytes, {
        method,
        selectedPageIndices: selectedIndices,
        pageRangeStrings: pageRangeInput ? [pageRangeInput] : [],
        pagesPerGroup,
        outputPrefix,
      });
      const zipUrl = URL.createObjectURL(zipBlob);
      setResult({
        outputs,
        totalPages: outputs.reduce((s, o) => s + o.pageCount, 0),
        sourcePageCount: doc.pageCount,
        zipUrl,
      });
    } catch (caught: any) {
      setErrors([caught instanceof Error ? caught.message : 'PDF splitting failed.']);
    } finally {
      setProcessing(false);
    }
  };

  const downloadOutput = (filename: string, url: string) => {
    const anchor = globalThis.document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    globalThis.document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const downloadZip = () => {
    if (!result) return;
    const anchor = globalThis.document.createElement('a');
    anchor.href = result.zipUrl;
    anchor.download = `${sanitizeFilename(outputPrefix)}-split.zip`;
    globalThis.document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const showPreview = () => {
    setPreviewId(doc?.name ?? 'document');
  };

  const hidePreview = () => {
    setPreviewId(null);
    if (previewCanvasRef.current) {
      previewCanvasRef.current = null;
    }
  };

  const totalOutputPages = result?.outputs.reduce(
    (sum, o) => sum + o.pageCount,
    0
  ) ?? 0;
  const totalOutputSize = result?.outputs.reduce(
    (sum, o) => sum + o.size,
    0
  ) ?? 0;

  const previewResult = result ? (
    result.outputs.map((out, i) => (
      <div key={i} className="pdf-splitter__result-item">
        <div className="pdf-splitter__result-item-info">
          <strong title={out.filename}>{out.filename}</strong>
          <div className="pdf-splitter__result-item-meta">
            <span>{out.pageCount} page{out.pageCount === 1 ? '' : 's'}</span>
            <span>·</span>
            <span>{out.pageRangeDesc}</span>
            <span>·</span>
            <span>{formatBytes(out.size)}</span>
          </div>
        </div>
        <div className="pdf-splitter__result-item-actions">
          <button
            type="button"
            className="pdf-splitter__button pdf-splitter__button--ghost"
            onClick={() => downloadOutput(out.filename, result!.zipUrl)}
          >
            <Download size={16} /> Download
          </button>
        </div>
      </div>
    ))
  ) : null;

  const uploadSection = (
    <section
      className={`pdf-splitter__upload${dragOver ? ' pdf-splitter__upload--active' : ''}`}
      onDragEnter={(event) => {
        event.preventDefault();
        setDragOver(true);
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragOver(false);
        void addFiles(Array.from(event.dataTransfer.files));
      }}
    >
      <div className="pdf-splitter__upload-icon">
        {loadingFiles ? <LoaderCircle className="pdf-splitter__spinner" size={30} /> : <Upload size={30} />}
      </div>
      <h2>{doc ? 'Replace PDF' : 'Upload PDF document'}</h2>
      <p>Drag and drop a PDF here, or browse from your device.</p>
      <button
        type="button"
        className="pdf-splitter__button pdf-splitter__button--primary"
        onClick={() => inputRef.current?.click()}
        disabled={loadingFiles || processing}
      >
        <Plus size={17} /> Browse PDF
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleInputChange}
        className="pdf-splitter__file-input"
      />
      <span>PDF only · 50 MB max · Processed locally in your browser</span>
    </section>
  );

  return (
    <div className="pdf-splitter">
      {errors.length > 0 && (
        <div className="pdf-splitter__errors" role="alert">
          {errors.map((error, i) => (
            <div key={i}><AlertCircle size={17} /><span>{error}</span></div>
          ))}
          <button type="button" onClick={() => setErrors([])} aria-label="Dismiss errors"><X size={16} /></button>
        </div>
      )}

      {result ? (
        <section className="pdf-splitter__result" aria-live="polite">
          <div className="pdf-splitter__result-icon"><CheckCircle2 size={34} /></div>
          <h2>PDF split successfully</h2>
          <p>Processing happened locally in your browser.</p>
          <div className="pdf-splitter__summary">
            <div><span>Output files</span><strong>{result.outputs.length}</strong></div>
            <div><span>Total pages</span><strong>{totalOutputPages}</strong></div>
            <div><span>Total size</span><strong>{formatBytes(totalOutputSize)}</strong></div>
            <div><span>Source pages</span><strong>{doc?.pageCount ?? 0}</strong></div>
          </div>
          <div className="pdf-splitter__result-list">{previewResult}</div>
          <div className="pdf-splitter__result-actions">
            <button
              type="button"
              className="pdf-splitter__button pdf-splitter__button--primary"
              onClick={downloadZip}
            >
              <Download size={18} /> Download All as ZIP
            </button>
            <button
              type="button"
              className="pdf-splitter__button pdf-splitter__button--secondary"
              onClick={clearAll}
            >
              Split another document
            </button>
          </div>
        </section>
      ) : (
        <>
          {uploadSection}

          {doc && (
            <div className="pdf-splitter__workspace">
              <section className="pdf-splitter__document-info">
                <header className="pdf-splitter__section-header">
                  <h2>Document</h2>
                  <p>
                    {doc.name} · {formatBytes(doc.size)} ·{' '}
                    {doc.pageCount} page{doc.pageCount === 1 ? '' : 's'}
                  </p>
                </header>
                <div className="pdf-splitter__document-meta">
                  <div><span>Filename</span><strong title={doc.name}>{doc.name}</strong></div>
                  <div><span>Size</span><strong>{formatBytes(doc.size)}</strong></div>
                  <div><span>Pages</span><strong>{doc.pageCount}</strong></div>
                  <button
                    type="button"
                    className="pdf-splitter__button pdf-splitter__button--secondary"
                    onClick={removeDoc}
                    style={{ marginTop: 8 }}
                  >
                    <Trash2 size={16} /> Remove
                  </button>
                </div>
                {doc.thumbnail && (
                  <div className="pdf-splitter__document-preview-wrap">
                    <img
                      src={doc.thumbnail}
                      alt={doc.name}
                      className="pdf-splitter__document-preview"
                    />
                  </div>
                )}
              </section>

              <section className="pdf-splitter__pages">
                <header className="pdf-splitter__section-header">
                  <div>
                    <h2>Pages</h2>
                    <p>
                      {selectedPages.size} of{' '}
                      {doc.pageCount} page{doc.pageCount === 1 ? '' : 's'} selected
                    </p>
                  </div>
                  <div className="pdf-splitter__page-controls">
                    <button
                      type="button"
                      className="pdf-splitter__button pdf-splitter__button--secondary"
                      onClick={selectAllPages}
                      disabled={selectedPages.size === doc.pageCount}
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      className="pdf-splitter__button pdf-splitter__button--secondary"
                      onClick={clearSelection}
                      disabled={selectedPages.size === 0}
                    >
                      Clear selection
                    </button>
                  </div>
                </header>
                <div className="pdf-splitter__page-grid">
                  {pageThumbnails.map((thumb) => (
                    <article
                      key={thumb.index}
                      className={
                        `pdf-splitter__page-card${
                          selectedPages.has(thumb.index)
                            ? ' pdf-splitter__page-card--selected'
                            : ''
                        }`
                      }
                    >
                      <label className="pdf-splitter__page-card-label">
                        <input
                          type="checkbox"
                          checked={selectedPages.has(thumb.index)}
                          onChange={() => togglePageSelection(thumb.index)}
                          aria-label={`Select page ${thumb.index + 1}`}
                          className="pdf-splitter__page-checkbox"
                        />
                        <div className="pdf-splitter__page-thumbnail-wrap">
                          {thumb.thumbnail ? (
                            <img
                              src={thumb.thumbnail}
                              alt={`Page ${thumb.index + 1}`}
                              className="pdf-splitter__page-thumbnail"
                              onClick={() => showPreview()}
                            />
                          ) : (
                            <div className="pdf-splitter__page-thumbnail-placeholder">
                              {thumb.loading ? (
                                <LoaderCircle size={20} className="pdf-splitter__spinner" />
                              ) : (
                                <FileText size={24} />
                              )}
                            </div>
                          )}
                        </div>
                        <span className="pdf-splitter__page-number">
                          Page {thumb.index + 1}
                        </span>
                      </label>
                    </article>
                  ))}
                </div>
              </section>

              <aside className="pdf-splitter__settings">
                <h2>Split settings</h2>
                <label>
                  <span>Split method</span>
                  <select
                    value={method}
                    onChange={(event) => {
                      setMethod(event.target.value as 'extract-selected' | 'split-all' | 'split-ranges' | 'split-groups');
                      setPageRangeInput('');
                      setPagesPerGroup(1);
                    }}
                    className="pdf-splitter__select"
                  >
                    <option value="extract-selected">Extract selected pages</option>
                    <option value="split-all">Split every page</option>
                    <option value="split-ranges">Split by page ranges</option>
                    <option value="split-groups">Split into equal page groups</option>
                  </select>
                </label>

                {(method === 'split-ranges' || method === 'split-groups') && (
                  <>
                    {method === 'split-ranges' && (
                      <>
                        <label>
                          <span>Page ranges</span>
                          <input
                            type="text"
                            value={pageRangeInput}
                            onChange={(event) => setPageRangeInput(event.target.value)}
                            placeholder="1-3, 5, 7-9"
                            aria-label="Page ranges"
                            className="pdf-splitter__input"
                          />
                          <small>
                            {pageRangeResult.error ||
                              `Examples: 1-3, 5, 7-9 (document has ${doc.pageCount} pages)`}
                          </small>
                        </label>
                      </>
                    )}

                    {method === 'split-groups' && (
                      <>
                        <label>
                          <span>Pages per file</span>
                          <input
                            type="number"
                            min={1}
                            max={doc.pageCount}
                            value={pagesPerGroup}
                            onChange={(event) =>
                              setPagesPerGroup(Math.max(1, Number(event.target.value) || 1))
                            }
                            aria-label="Pages per file"
                            className="pdf-splitter__input"
                          />
                          <small>
                            {Math.ceil(
                              doc.pageCount / Math.max(1, pagesPerGroup)
                            )} file(s) will be created
                          </small>
                        </label>
                      </>
                    )}
                  </>
                )}

                <label>
                  <span>Output filename prefix</span>
                  <input
                    type="text"
                    value={outputPrefix}
                    onChange={(event) => setOutputPrefix(event.target.value)}
                    placeholder="document"
                    aria-label="Output filename prefix"
                    className="pdf-splitter__input"
                  />
                  <small>Prefix applied to each output file</small>
                </label>

                {progress && processing && (
                  <div className="pdf-splitter__progress" role="status">
                    <div>
                      <span>{progress.message}</span>
                      <strong>{progress.percentage}%</strong>
                    </div>
                    <div className="pdf-splitter__progress-track">
                      <span style={{ width: `${progress.percentage}%` }} />
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  className="pdf-splitter__button pdf-splitter__button--primary pdf-splitter__split"
                  onClick={() => void runSplit()}
                  disabled={
                    processing ||
                    loadingFiles ||
                    doc === null ||
                    targetPageIndices.length === 0
                  }
                >
                  {processing ? (
                    <LoaderCircle size={18} className="pdf-splitter__spinner" />
                  ) : (
                    <Scissors size={18} />
                  )}
                  {processing ? 'Splitting PDF…' : `Split into ${targetPageIndices.length} file${
                    targetPageIndices.length === 1 ? '' : 's'
                  }`}
                </button>

                {validationError && (
                  <div className="pdf-splitter__validation-error">
                    {validationError}
                  </div>
                )}
              </aside>
            </div>
          )}
        </>
      )}

      {previewId && (
        <div
          className="pdf-splitter__preview-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) hidePreview();
          }}
        >
          <div className="pdf-splitter__preview" role="dialog" aria-modal="true" aria-label="PDF preview">
            <header className="pdf-splitter__preview-header">
              <div className="pdf-splitter__preview-title-wrap">
                <FileText size={18} />
                <div>
                  <h2>Preview</h2>
                  <p title={previewId}>{previewId}</p>
                </div>
              </div>
              <button
                type="button"
                className="pdf-splitter__icon-button"
                onClick={hidePreview}
                aria-label="Close preview"
              >
                <X size={18} />
              </button>
            </header>
            <div className="pdf-splitter__preview-meta">
              <span>PDF</span>
              <span>{formatBytes(doc?.bytes?.byteLength ?? 0)}</span>
              <span>
                {doc?.pageCount ?? 0} page{
                  doc?.pageCount === 1 ? '' : 's'
                }
              </span>
            </div>
            <div className="pdf-splitter__preview-canvas-wrap">
              <canvas
                ref={previewCanvasRef}
                className="pdf-splitter__preview-canvas"
                aria-hidden="true"
              />
            </div>
            <footer className="pdf-splitter__preview-footer">
              <button
                type="button"
                className="pdf-splitter__button pdf-splitter__button--secondary"
                onClick={hidePreview}
              >
                Close preview
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}