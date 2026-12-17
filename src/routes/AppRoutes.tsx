import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import Dashboard from '../pages/Dashboard';
import CategoryPage from '../pages/CategoryPage';
import ToolPage from '../pages/ToolPage';
import Settings from '../pages/Settings';
import CalculatorPage from '../pages/tools/CalculatorPage';
import PasswordGeneratorPage from '../pages/tools/PasswordGeneratorPage';
import UnitConverterPage from '../pages/tools/UnitConverterPage';
import PercentageCalculatorPage from '../pages/tools/PercentageCalculatorPage';
import CurrencyConverterPage from '../pages/tools/CurrencyConverterPage';
import AgeCalculatorPage from '../pages/tools/AgeCalculatorPage';
import DateCalculatorPage from '../pages/tools/DateCalculatorPage';
import TextCaseConverterPage from '../pages/tools/TextCaseConverterPage';
import WordCounterPage from '../pages/tools/WordCounterPage';
import TextDiffCheckerPage from '../pages/tools/TextDiffCheckerPage';
import JsonFormatterPage from '../pages/tools/JsonFormatterPage';
import ApiRequestTesterPage from '../pages/tools/ApiRequestTesterPage';
import Base64EncoderDecoderPage from '../pages/tools/Base64EncoderDecoderPage';
import UrlEncoderDecoderPage from '../pages/tools/UrlEncoderDecoderPage';
import ColorConverterPage from '../pages/tools/ColorConverterPage';
import GradientGeneratorPage from '../pages/tools/GradientGeneratorPage';
import BoxShadowGeneratorPage from '../pages/tools/BoxShadowGeneratorPage';
import FlexboxGeneratorPage from '../pages/tools/FlexboxGeneratorPage';
import GridGeneratorPage from '../pages/tools/GridGeneratorPage';
import BorderGeneratorPage from '../pages/tools/BorderGeneratorPage';
import TransformGeneratorPage from '../pages/tools/TransformGeneratorPage';
import JwtDecoderPage from '../pages/tools/JwtDecoderPage';
import RegexTesterPage from '../pages/tools/RegexTesterPage';
import UuidGeneratorPage from '../pages/tools/UuidGeneratorPage';
import MarkdownEditorPage from '../pages/tools/MarkdownEditorPage';
import TimestampConverterPage from '../pages/tools/TimestampConverterPage';
import QrCodeGeneratorPage from '../pages/tools/QrCodeGeneratorPage';
import BarcodeGeneratorPage from '../pages/tools/BarcodeGeneratorPage';
import ImageCompressorPage from '../pages/tools/ImageCompressorPage';
import ImageResizerPage from '../pages/tools/ImageResizerPage';
import ImageCropperPage from '../pages/tools/ImageCropperPage';
import ImageFormatConverterPage from '../pages/tools/ImageFormatConverterPage';
import ImageToBase64Page from '../pages/tools/ImageToBase64Page';
import Base64ToImagePage from '../pages/tools/Base64ToImagePage';
import ImageToPdfPage from '../pages/tools/ImageToPdfPage';
import PdfToImagePage from '../pages/tools/PdfToImagePage';
import PdfEditorPage from '../pages/tools/PdfEditorPage';
import PdfMergerPage from '../pages/tools/PdfMergerPage';
import PdfSplitterPage from '../pages/tools/PdfSplitterPage';
import ImageWatermarkPage from '../pages/tools/ImageWatermarkPage';
import ImageMetadataViewerPage from '../pages/tools/ImageMetadataViewerPage';
import ImageBackgroundRemoverPage from '../pages/tools/ImageBackgroundRemoverPage';
import ImageBlurPage from '../pages/tools/ImageBlurPage';
import ImagePixelatePage from '../pages/tools/ImagePixelatePage';
import ImageColorPickerPage from '../pages/tools/ImageColorPickerPage';
import ImageColorPaletteGeneratorPage from '../pages/tools/ImageColorPaletteGeneratorPage';
import ImageColorReplacerPage from '../pages/tools/ImageColorReplacerPage';
import ImageGrayscaleConverterPage from '../pages/tools/ImageGrayscaleConverterPage';
import ImageBrightnessContrastAdjusterPage from '../pages/tools/ImageBrightnessContrastAdjusterPage';
import ImageSaturationAdjusterPage from '../pages/tools/ImageSaturationAdjusterPage';
import ImageSharpeningPage from '../pages/tools/ImageSharpeningPage';
import ImageNoiseReductionPage from '../pages/tools/ImageNoiseReductionPage';
import ImageVignettePage from '../pages/tools/ImageVignettePage';
import { categories, tools } from '../data/tools';

const QrCodeScannerPage = lazy(() => import('../pages/tools/QrCodeScannerPage'));
const BarcodeScannerPage = lazy(() => import('../pages/tools/BarcodeScannerPage'));

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/dashboard" element={<Navigate to="/" replace />} />

        {/* Category routes */}
        {categories.map((cat) => (
          <Route key={cat.id} path={`/${cat.id}`} element={<CategoryPage />} />
        ))}

        {/* Dedicated Tool routes */}
        <Route path="/calculators/calculator" element={<CalculatorPage />} />
        <Route path="/developer/password-generator" element={<PasswordGeneratorPage />} />
        <Route path="/calculators/unit-converter" element={<UnitConverterPage />} />
        <Route path="/calculators/percentage-calculator" element={<PercentageCalculatorPage />} />
        <Route path="/calculators/currency-converter" element={<CurrencyConverterPage />} />
        <Route path="/calculators/age-calculator" element={<AgeCalculatorPage />} />
        <Route path="/calculators/date-calculator" element={<DateCalculatorPage />} />
        <Route path="/text/case-converter" element={<TextCaseConverterPage />} />
        <Route path="/text/word-counter" element={<WordCounterPage />} />
        <Route path="/text/diff-checker" element={<TextDiffCheckerPage />} />
        <Route path="/developer/json-formatter" element={<JsonFormatterPage />} />
        <Route path="/developer/regex-tester" element={<RegexTesterPage />} />
        <Route path="/developer/uuid-generator" element={<UuidGeneratorPage />} />
        <Route path="/developer/timestamp-converter" element={<TimestampConverterPage />} />
        <Route path="/generators/qr-code-generator" element={<QrCodeGeneratorPage />} />
        <Route path="/generators/barcode-generator" element={<BarcodeGeneratorPage />} />
        <Route
          path="/generators/qr-code-scanner"
          element={(
            <Suspense fallback={<div className="tool-view">Loading QR Code Scanner…</div>}>
              <QrCodeScannerPage />
            </Suspense>
          )}
        />
        <Route
          path="/generators/barcode-scanner"
          element={(
            <Suspense fallback={<div className="tool-view">Loading Barcode Scanner…</div>}>
              <BarcodeScannerPage />
            </Suspense>
          )}
        />
        <Route path="/developer/api-request-tester" element={<ApiRequestTesterPage />} />
        <Route path="/developer/base64-encoder-decoder" element={<Base64EncoderDecoderPage />} />
        <Route path="/developer/url-encoder-decoder" element={<UrlEncoderDecoderPage />} />
        <Route path="/developer/jwt-decoder" element={<JwtDecoderPage />} />
        <Route path="/text/markdown-editor" element={<MarkdownEditorPage />} />
        <Route path="/design/color-converter" element={<ColorConverterPage />} />
        <Route path="/design/gradient-generator" element={<GradientGeneratorPage />} />
        <Route path="/design/box-shadow-generator" element={<BoxShadowGeneratorPage />} />
        <Route path="/design/flexbox-generator" element={<FlexboxGeneratorPage />} />
        <Route path="/design/grid-generator" element={<GridGeneratorPage />} />
        <Route path="/design/border-generator" element={<BorderGeneratorPage />} />
        <Route path="/design/transform-generator" element={<TransformGeneratorPage />} />
        <Route path="/image-tools/image-compressor" element={<ImageCompressorPage />} />
        <Route path="/image-tools/image-resizer" element={<ImageResizerPage />} />
        <Route path="/image-tools/image-cropper" element={<ImageCropperPage />} />
        <Route path="/image-tools/image-to-base64" element={<ImageToBase64Page />} />
        <Route path="/image-tools/image-format-converter" element={<ImageFormatConverterPage />} />
        <Route path="/image-tools/base64-to-image" element={<Base64ToImagePage />} />
        <Route path="/image-tools/image-to-pdf" element={<ImageToPdfPage />} />
        <Route path="/image-tools/pdf-to-image" element={<PdfToImagePage />} />
        <Route path="/pdf-tools/pdf-editor" element={<PdfEditorPage />} />
        <Route path="/pdf-tools/pdf-merger" element={<PdfMergerPage />} />
        <Route path="/pdf-tools/pdf-splitter" element={<PdfSplitterPage />} />
        <Route path="/image-tools/image-watermark" element={<ImageWatermarkPage />} />
        <Route path="/image-tools/image-metadata-viewer" element={<ImageMetadataViewerPage />} />
        <Route path="/image-tools/background-remover" element={<ImageBackgroundRemoverPage />} />
        <Route path="/image-tools/image-blur" element={<ImageBlurPage />} />
        <Route path="/image-tools/image-pixelate" element={<ImagePixelatePage />} />
        <Route path="/image-tools/image-color-picker" element={<ImageColorPickerPage />} />
        <Route path="/image-tools/color-palette-generator" element={<ImageColorPaletteGeneratorPage />} />
        <Route path="/image-tools/image-color-replacer" element={<ImageColorReplacerPage />} />
        <Route path="/image-tools/grayscale-converter" element={<ImageGrayscaleConverterPage />} />
        <Route path="/image-tools/brightness-contrast-adjuster" element={<ImageBrightnessContrastAdjusterPage />} />
        <Route path="/image-tools/saturation-adjuster" element={<ImageSaturationAdjusterPage />} />
        <Route path="/image-tools/image-sharpening" element={<ImageSharpeningPage />} />
        <Route path="/image-tools/image-noise-reduction" element={<ImageNoiseReductionPage />} />
        <Route path="/image-tools/image-vignette" element={<ImageVignettePage />} />

        {/* Placeholder tool routes */}
        {tools
          .filter((tool) => tool.route !== '/calculators/calculator' && tool.route !== '/developer/password-generator' && tool.route !== '/developer/json-formatter' && tool.route !== '/developer/regex-tester' && tool.route !== '/developer/uuid-generator' && tool.route !== '/developer/timestamp-converter' && tool.route !== '/developer/base64-encoder-decoder' && tool.route !== '/developer/url-encoder-decoder' && tool.route !== '/developer/jwt-decoder' && tool.route !== '/calculators/unit-converter' && tool.route !== '/calculators/percentage-calculator' && tool.route !== '/calculators/currency-converter' && tool.route !== '/calculators/age-calculator' && tool.route !== '/calculators/date-calculator' && tool.route !== '/text/case-converter' && tool.route !== '/text/word-counter' && tool.route !== '/text/diff-checker' && tool.route !== '/text/markdown-editor' && tool.route !== '/design/color-converter' && tool.route !== '/design/gradient-generator' && tool.route !== '/design/box-shadow-generator' && tool.route !== '/design/flexbox-generator' && tool.route !== '/design/grid-generator' && tool.route !== '/generators/qr-code-generator' && tool.route !== '/generators/barcode-generator' && tool.route !== '/generators/qr-code-scanner' && tool.route !== '/generators/barcode-scanner' && tool.route !== '/image-tools/image-to-base64' && tool.route !== '/image-tools/base64-to-image' && tool.route !== '/image-tools/image-to-pdf' && tool.route !== '/image-tools/image-color-picker' && tool.route !== '/image-tools/color-palette-generator' && tool.route !== '/image-tools/image-color-replacer' && tool.route !== '/image-tools/grayscale-converter' && tool.route !== '/image-tools/brightness-contrast-adjuster' && tool.route !== '/image-tools/saturation-adjuster' && tool.route !== '/image-tools/image-sharpening' && tool.route !== '/image-tools/image-noise-reduction' && tool.route !== '/image-tools/image-vignette' && tool.route !== '/pdf-tools/pdf-editor' && tool.route !== '/pdf-tools/pdf-merger' && tool.route !== '/pdf-tools/pdf-splitter')
          .map((t) => (
            <Route key={t.id} path={t.route} element={<ToolPage />} />
          ))}

        {/* Settings */}
        <Route path="/settings" element={<Settings />} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

