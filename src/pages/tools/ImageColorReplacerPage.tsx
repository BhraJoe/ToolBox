import Icon from '../../components/common/Icon';
import ImageColorReplacer from '../../components/tools/image-color-replacer/ImageColorReplacer';

export default function ImageColorReplacerPage() {
  return (
    <div className="tool-view">
      <div className="tool-view__header">
        <div className="tool-view__icon-wrap">
          <Icon name="image" size={28} />
        </div>
        <div>
          <h1 className="tool-view__title">Image Color Replacer</h1>
          <p className="tool-view__desc">
            Select and replace colors in images with adjustable matching tolerance and live preview. Processing stays on your device.
          </p>
        </div>
      </div>
      <ImageColorReplacer />
    </div>
  );
}
