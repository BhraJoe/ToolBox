import Icon from '../../components/common/Icon';
import ImageGrayscaleConverter from '../../components/tools/image-grayscale-converter/ImageGrayscaleConverter';

export default function ImageGrayscaleConverterPage() {
  return (
    <div className="tool-view">
      <div className="tool-view__header">
        <div className="tool-view__icon-wrap">
          <Icon name="image" size={28} />
        </div>
        <div>
          <h1 className="tool-view__title">Image Grayscale Converter</h1>
          <p className="tool-view__desc">
            Convert images into grayscale, black-and-white, or sepia with adjustable image controls.
          </p>
        </div>
      </div>
      <ImageGrayscaleConverter />
    </div>
  );
}
