import Icon from '../../components/common/Icon';
import ImageNoiseReduction from '../../components/tools/image-noise-reduction/ImageNoiseReduction';

export default function ImageNoiseReductionPage() {
  return (
    <div className="tool-view">
      <div className="tool-view__header">
        <div className="tool-view__icon-wrap">
          <Icon name="image" size={28} />
        </div>
        <div>
          <h1 className="tool-view__title">Image Noise Reduction Tool</h1>
          <p className="tool-view__desc">
            Reduce image grain, speckles, and unwanted noise while preserving details and edges.
          </p>
        </div>
      </div>
      <ImageNoiseReduction />
    </div>
  );
}
