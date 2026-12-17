import Icon from '../../components/common/Icon';
import PdfSplitter from '../../components/tools/pdf-splitter/PdfSplitter';

export default function PdfSplitterPage() {
  return (
    <div className="tool-view">
      <div className="tool-view__header">
        <div className="tool-view__icon-wrap">
          <Icon name="scissors" size={28} />
        </div>
        <div>
          <h1 className="tool-view__title">PDF Splitter</h1>
          <p className="tool-view__desc">
            Split PDF documents into individual pages or custom page ranges and download the resulting files.
          </p>
        </div>
      </div>
      <PdfSplitter />
    </div>
  );
}