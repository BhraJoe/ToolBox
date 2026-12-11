import Icon from '../../components/common/Icon';
import PdfMerger from '../../components/tools/pdf-merger/PdfMerger';

export default function PdfMergerPage() {
  return (
    <div className="tool-view">
      <div className="tool-view__header">
        <div className="tool-view__icon-wrap">
          <Icon name="file-check" size={28} />
        </div>
        <div>
          <h1 className="tool-view__title">PDF Merger</h1>
          <p className="tool-view__desc">
            Combine PDF files locally, arrange their order, select pages, and download one merged document.
          </p>
        </div>
      </div>
      <PdfMerger />
    </div>
  );
}
