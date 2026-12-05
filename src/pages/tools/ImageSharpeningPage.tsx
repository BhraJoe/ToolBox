import Icon from '../../components/common/Icon';
import ImageSharpening from '../../components/tools/image-sharpening/ImageSharpening';

export default function ImageSharpeningPage() {
  return (
    <div className="tool-view">
      <div className="tool-view__header">
        <div className="tool-view__icon-wrap">
          <Icon name="image" size={28} />
        </div>
        <div>
          <h1 className="tool-view__title">Image Sharpening Tool</h1>
          <p className="tool-view__desc">
            Sharpen soft or blurry images and enhance fine details with adjustable sharpening controls.
          </p>
        </div>
      </div>
      <ImageSharpening />
    </div>
  );
}
