import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  GripVertical,
  LoaderCircle,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import PdfPreviewModal from './PdfPreviewModal';
import {
  DEFAULT_OUTPUT_FILENAME,
  PDF_MERGER,
  formatBytes,
  mergePdfs,
  parsePageRange,
  readPdfFile,
  renderPdfThumbnail,
  sanitizeOutputFilename,
  type MergeProgress,
  type MergeResult,
} from '../../../utils/pdfMerger';
import './pdf-merger.css';

interface PdfDocumentItem {
  id: string;
  file: File;
  bytes: Uint8Array;
  name: string;
  size: number;
  pageCount: number;
  thumbnail: string | null;
  pageSelection: string;
  status: 'ready';
}

interface MergeSummary extends MergeResult {
  sourceCount: number;
  filename: string;
  url: string;
}

export default function PdfMerger() {
  const inputRef = useRef<HTMLInputElement>(null);
  const dragIdRef = useRef<string | null>(null);
  const [documents, setDocuments] = useState<PdfDocumentItem[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState<MergeProgress | null>(null);
  const [outputFilename, setOutputFilename] = useState(DEFAULT_OUTPUT_FILENAME);
  const [preservePageSizes, setPreservePageSizes] = useState(true);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [result, setResult] = useState<MergeSummary | null>(null);

  useEffect(() => {
    return () => {
      if (result?.url) URL.revokeObjectURL(result.url);
    };
  }, [result]);

  const clearAll = useCallback(() => {
    if (result?.url) URL.revokeObjectURL(result.url);
    setDocuments([]);
    setErrors([]);
    setResult(null);
    setProgress(null);
    setOutputFilename(DEFAULT_OUTPUT_FILENAME);
  }, [result]);

  const addFiles = useCallback(async (files: File[]) => {
    if (files.length === 0) return;
    setLoadingFiles(true);
    setErrors([]);

    setDocuments((current) => {
      if (current.length + files.length > PDF_MERGER.MAX_FILES) {
        setErrors([`A maximum of ${PDF_MERGER.MAX_FILES} PDFs can be merged at once.`]);
        return current;
      }
      return current;
    });

    const accepted: PdfDocumentItem[] = [];
    const nextErrors: string[] = [];
    let remainingSlots = PDF_MERGER.MAX_FILES - documents.length;
    let totalSize = documents.reduce((sum, item) => sum + item.size, 0);

    for (const file of files) {
      if (remainingSlots <= 0) {
        nextErrors.push(`"${file.name}" was not added because the ${PDF_MERGER.MAX_FILES}-file limit was reached.`);
        continue;
      }
      if (totalSize + file.size > PDF_MERGER.MAX_TOTAL_SIZE) {
        nextErrors.push(`"${file.name}" was not added because the ${formatBytes(PDF_MERGER.MAX_TOTAL_SIZE)} total limit would be exceeded.`);
        continue;
      }
      try {
        const validated = await readPdfFile(file);
        const thumbnail = await renderPdfThumbnail(validated.bytes);
        accepted.push({
          id: `${Date.now()}-${crypto.randomUUID()}`,
          file,
          bytes: validated.bytes,
          name: file.name,
          size: file.size,
          pageCount: validated.pageCount,
          thumbnail,
          pageSelection: 'all',
          status: 'ready',
        });
        remainingSlots -= 1;
        totalSize += file.size;
      } catch (caught) {
        nextErrors.push(caught instanceof Error ? caught.message : `"${file.name}" could not be opened.`);
      }
    }

    if (accepted.length > 0) setDocuments((current) => [...current, ...accepted]);
    setErrors(nextErrors);
    setLoadingFiles(false);
  }, [documents]);

  const onInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    void addFiles(Array.from(event.target.files ?? []));
    event.target.value = '';
  };

  const removeDocument = (id: string) => {
    setDocuments((items) => items.filter((item) => item.id !== id));
  };

  const moveDocument = (id: string, offset: -1 | 1) => {
    setDocuments((items) => {
      const index = items.findIndex((item) => item.id === id);
      const target = index + offset;
      if (index < 0 || target < 0 || target >= items.length) return items;
      const next = [...items];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const reorderFromDrag = (targetId: string) => {
    const sourceId = dragIdRef.current;
    dragIdRef.current = null;
    if (!sourceId || sourceId === targetId) return;
    setDocuments((items) => {
      const sourceIndex = items.findIndex((item) => item.id === sourceId);
      const targetIndex = items.findIndex((item) => item.id === targetId);
      if (sourceIndex < 0 || targetIndex < 0) return items;
      const next = [...items];
      const [moved] = next.splice(sourceIndex, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
  };

  const updateSelection = (id: string, value: string) => {
    setDocuments((items) => items.map((item) => item.id === id ? { ...item, pageSelection: value } : item));
  };

  const selectedPageCount = (item: PdfDocumentItem) =>
    parsePageRange(item.pageSelection, item.pageCount).pages.length;

  const merge = async () => {
    setErrors([]);
    setResult(null);
    setProgress(null);

    if (documents.length === 0) {
      setErrors(['Add at least one PDF before merging.']);
      return;
    }

    const sources = [];
    for (const item of documents) {
      const parsed = parsePageRange(item.pageSelection, item.pageCount);
      if (parsed.error) {
        setErrors([`"${item.name}": ${parsed.error}`]);
        return;
      }
      sources.push({ name: item.name, bytes: item.bytes, pages: parsed.pages });
    }

    setProcessing(true);
    try {
      const merged = await mergePdfs(sources, { preservePageSizes }, setProgress);
      if (result?.url) URL.revokeObjectURL(result.url);
      const filename = sanitizeOutputFilename(outputFilename);
      const url = URL.createObjectURL(new Blob([merged.bytes.slice().buffer], { type: 'application/pdf' }));
      setResult({ ...merged, sourceCount: documents.length, filename, url });
      setOutputFilename(filename);
    } catch (caught) {
      setErrors([caught instanceof Error ? caught.message : 'The PDFs could not be merged.']);
    } finally {
      setProcessing(false);
    }
  };

  const download = () => {
    if (!result) return;
    const anchor = window.document.createElement('a');
    anchor.href = result.url;
    anchor.download = result.filename;
    window.document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const previewDocument = documents.find((item) => item.id === previewId);
  const totalSelectedPages = documents.reduce((sum, item) => sum + selectedPageCount(item), 0);

  return (
    <div className="pdf-merger">
      {errors.length > 0 && (
        <div className="pdf-merger__errors" role="alert">
          {errors.map((error) => (
            <div key={error}><AlertCircle size={17} /><span>{error}</span></div>
          ))}
          <button type="button" onClick={() => setErrors([])} aria-label="Dismiss errors"><X size={16} /></button>
        </div>
      )}

      {result ? (
        <section className="pdf-merger__result" aria-live="polite">
          <div className="pdf-merger__result-icon"><CheckCircle2 size={34} /></div>
          <h2>PDF merged successfully</h2>
          <p>Your merged document is ready. Processing happened locally in your browser.</p>
          <div className="pdf-merger__summary">
            <div><span>Output file</span><strong title={result.filename}>{result.filename}</strong></div>
            <div><span>Source PDFs</span><strong>{result.sourceCount}</strong></div>
            <div><span>Pages merged</span><strong>{result.pageCount}</strong></div>
            <div><span>File size</span><strong>{formatBytes(result.size)}</strong></div>
          </div>
          <div className="pdf-merger__result-actions">
            <button type="button" className="pdf-merger__button pdf-merger__button--primary" onClick={download}>
              <Download size={18} /> Download PDF
            </button>
            <button type="button" className="pdf-merger__button pdf-merger__button--secondary" onClick={() => setResult(null)}>
              Merge another set
            </button>
          </div>
        </section>
      ) : (
        <>
          <section
            className={`pdf-merger__upload${dragOver ? ' pdf-merger__upload--active' : ''}`}
            onDragEnter={(event) => { event.preventDefault(); setDragOver(true); }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragOver(false); }}
            onDrop={(event) => {
              event.preventDefault();
              setDragOver(false);
              void addFiles(Array.from(event.dataTransfer.files));
            }}
          >
            <div className="pdf-merger__upload-icon">
              {loadingFiles ? <LoaderCircle className="pdf-merger__spinner" size={30} /> : <Upload size={30} />}
            </div>
            <h2>{documents.length ? 'Add more PDF documents' : 'Upload PDF documents'}</h2>
            <p>Drag and drop PDFs here, or browse from your device.</p>
            <button type="button" className="pdf-merger__button pdf-merger__button--primary" onClick={() => inputRef.current?.click()} disabled={loadingFiles}>
              <Plus size={17} /> Browse PDFs
            </button>
            <input ref={inputRef} type="file" accept=".pdf,application/pdf" multiple onChange={onInputChange} className="pdf-merger__file-input" />
            <span>PDF only · 50 MB per file · 20 files · 200 MB total · Processed locally</span>
          </section>

          {documents.length > 0 && (
            <div className="pdf-merger__workspace">
              <section className="pdf-merger__documents">
                <header className="pdf-merger__section-header">
                  <div><h2>Documents</h2><p>{documents.length} PDF{documents.length === 1 ? '' : 's'} · {totalSelectedPages} selected page{totalSelectedPages === 1 ? '' : 's'}</p></div>
                  <button type="button" className="pdf-merger__clear" onClick={clearAll}><Trash2 size={15} /> Clear all</button>
                </header>

                <div className="pdf-merger__document-list">
                  {documents.map((item, index) => {
                    const parsed = parsePageRange(item.pageSelection, item.pageCount);
                    return (
                      <article
                        key={item.id}
                        className="pdf-merger__document"
                        draggable
                        onDragStart={() => { dragIdRef.current = item.id; }}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => { event.preventDefault(); reorderFromDrag(item.id); }}
                      >
                        <GripVertical className="pdf-merger__grip" size={18} aria-hidden="true" />
                        <button type="button" className="pdf-merger__thumbnail" onClick={() => setPreviewId(item.id)} aria-label={`Preview ${item.name}`}>
                          {item.thumbnail ? <img src={item.thumbnail} alt="" /> : <FileText size={32} />}
                        </button>
                        <div className="pdf-merger__document-info">
                          <strong title={item.name}>{item.name}</strong>
                          <div className="pdf-merger__meta">
                            <span>{formatBytes(item.size)}</span><span>PDF</span><span>{item.pageCount} pages</span><span className="pdf-merger__ready">Ready</span>
                          </div>
                          <label className="pdf-merger__page-selection">
                            <span>Pages</span>
                            <input
                              value={item.pageSelection}
                              onChange={(event) => updateSelection(item.id, event.target.value)}
                              aria-label={`Page selection for ${item.name}`}
                              placeholder="all"
                            />
                            <small className={parsed.error ? 'pdf-merger__invalid' : ''}>
                              {parsed.error ?? `${parsed.pages.length} selected`}
                            </small>
                          </label>
                        </div>
                        <div className="pdf-merger__document-actions">
                          <button type="button" onClick={() => setPreviewId(item.id)} aria-label={`Preview ${item.name}`} title="Preview"><Eye size={16} /></button>
                          <button type="button" onClick={() => moveDocument(item.id, -1)} disabled={index === 0} aria-label={`Move ${item.name} up`} title="Move up"><ArrowUp size={16} /></button>
                          <button type="button" onClick={() => moveDocument(item.id, 1)} disabled={index === documents.length - 1} aria-label={`Move ${item.name} down`} title="Move down"><ArrowDown size={16} /></button>
                          <button type="button" className="pdf-merger__remove" onClick={() => removeDocument(item.id)} aria-label={`Remove ${item.name}`} title="Remove"><Trash2 size={16} /></button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>

              <aside className="pdf-merger__settings">
                <h2>Merge settings</h2>
                <label>
                  <span>Output filename</span>
                  <input value={outputFilename} onChange={(event) => setOutputFilename(event.target.value)} aria-label="Output filename" />
                </label>
                <label className="pdf-merger__checkbox">
                  <input type="checkbox" checked={preservePageSizes} onChange={(event) => setPreservePageSizes(event.target.checked)} />
                  <span><strong>Preserve original sizes</strong><small>Keep each page's dimensions and orientation.</small></span>
                </label>
                <div className="pdf-merger__order"><strong>Maintain document order</strong><span>Documents merge exactly as shown.</span></div>

                {progress && processing && (
                  <div className="pdf-merger__progress" role="status">
                    <div><span>{progress.message}</span><strong>{progress.total ? Math.round((progress.completed / progress.total) * 100) : 0}%</strong></div>
                    <div className="pdf-merger__progress-track"><span style={{ width: `${progress.total ? (progress.completed / progress.total) * 100 : 0}%` }} /></div>
                  </div>
                )}

                <button type="button" className="pdf-merger__merge" onClick={() => void merge()} disabled={processing || loadingFiles}>
                  {processing ? <LoaderCircle size={18} className="pdf-merger__spinner" /> : <FileText size={18} />}
                  {processing ? 'Merging PDFs…' : `Merge ${documents.length} PDF${documents.length === 1 ? '' : 's'} (${totalSelectedPages} pages)`}
                </button>
              </aside>
            </div>
          )}
        </>
      )}

      {previewDocument && (
        <PdfPreviewModal
          name={previewDocument.name}
          size={previewDocument.size}
          pageCount={previewDocument.pageCount}
          bytes={previewDocument.bytes}
          onClose={() => setPreviewId(null)}
        />
      )}
    </div>
  );
}
