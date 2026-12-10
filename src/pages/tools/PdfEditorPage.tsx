import Icon from '../../components/common/Icon';
import PdfEditor from '../../components/tools/pdf-editor/PdfEditor';

export default function PdfEditorPage() {
  return (
    <div className="tool-view">
      <div className="tool-view__header">
        <div className="tool-view__icon-wrap">
          <Icon name="file-text" size={28} />
        </div>
        <div>
          <h1 className="tool-view__title">PDF Editor</h1>
          <p className="tool-view__desc">
            View and edit PDF documents locally by adding text, highlights, drawings, shapes, and images.
          </p>
        </div>
      </div>
      <PdfEditor />
    </div>
  );
}
