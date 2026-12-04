import Icon from '../../components/common/Icon';
import ImageSaturationAdjuster from '../../components/tools/image-saturation-adjuster/ImageSaturationAdjuster';

export default function ImageSaturationAdjusterPage() {
  return (
    <div className="tool-view">
      <div className="tool-view__header">
        <div className="tool-view__icon-wrap">
          <Icon name="image" size={28} />
        </div>
        <div>
          <h1 className="tool-view__title">Image Saturation Adjuster</h1>
          <p className="tool-view__desc">
            Increase or decrease image saturation, adjust vibrance, and create natural or vivid color effects.
          </p>
        </div>
      </div>
      <ImageSaturationAdjuster />
    </div>
  );
}
