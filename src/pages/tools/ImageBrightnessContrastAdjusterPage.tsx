import Icon from '../../components/common/Icon';
import ImageBrightnessContrastAdjuster from '../../components/tools/image-brightness-contrast-adjuster/ImageBrightnessContrastAdjuster';

export default function ImageBrightnessContrastAdjusterPage() {
  return (
    <div className="tool-view">
      <div className="tool-view__header">
        <div className="tool-view__icon-wrap">
          <Icon name="image" size={28} />
        </div>
        <div>
          <h1 className="tool-view__title">Image Brightness &amp; Contrast Adjuster</h1>
          <p className="tool-view__desc">
            Adjust brightness, contrast, exposure, highlights, shadows, gamma, and color appearance locally.
          </p>
        </div>
      </div>
      <ImageBrightnessContrastAdjuster />
    </div>
  );
}
