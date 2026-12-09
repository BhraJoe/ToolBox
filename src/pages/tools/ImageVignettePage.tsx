import Icon from '../../components/common/Icon';
import ImageVignette from '../../components/tools/image-vignette/ImageVignette';

export default function ImageVignettePage() {
  return (
    <div className="tool-view">
      <div className="tool-view__header">
        <div className="tool-view__icon-wrap">
          <Icon name="image" size={28} />
        </div>
        <div>
          <h1 className="tool-view__title">Image Vignette Effect Tool</h1>
          <p className="tool-view__desc">
            Add customizable dark or bright vignette effects with adjustable shape, position, and intensity.
          </p>
        </div>
      </div>
      <ImageVignette />
    </div>
  );
}
