// ─── Tool Registry ─────────────────────────────────────────────────────────

export type ToolStatus = "available" | "coming-soon";

export interface Tool {
  id: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  route: string;
  status: ToolStatus;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  description: string;
  route: string;
}

// ─── Categories ────────────────────────────────────────────────────────────

export const categories: Category[] = [
  {
    id: "calculators",
    name: "Calculators",
    icon: "calculator",
    description: "Math, finance, date and unit calculators for everyday use.",
    route: "/calculators",
  },
  {
    id: "developer",
    name: "Developer",
    icon: "code",
    description: "Essential tools for software developers and engineers.",
    route: "/developer",
  },
  {
    id: "text",
    name: "Text",
    icon: "file-text",
    description: "Text manipulation, formatting and analysis tools.",
    route: "/text",
  },
  {
    id: "web",
    name: "Web",
    icon: "globe",
    description: "URL utilities, SEO and web development helpers.",
    route: "/web",
  },
  {
    id: "design",
    name: "Design",
    icon: "palette",
    description: "Color, image and visual design utilities.",
    route: "/design",
  },
  {
    id: "image-tools",
    name: "Image Tools",
    icon: "image",
    description: "Resize, compress, convert and edit images locally.",
    route: "/image-tools",
  },
  {
    id: "pdf-tools",
    name: "PDF Tools",
    icon: "file-text",
    description: "View, edit, convert and manage PDF documents locally.",
    route: "/pdf-tools",
  },
  {
    id: "business",
    name: "Business",
    icon: "briefcase",
    description: "Invoice, expense and business management tools.",
    route: "/business",
  },
  {
    id: "ghana",
    name: "Ghana",
    icon: "map-pin",
    description: "Tools tailored for Ghanaian users and businesses.",
    route: "/ghana",
  },
  {
    id: "ai",
    name: "AI",
    icon: "bot",
    description: "AI-powered content, code and productivity tools.",
    route: "/ai",
  },
  {
    id: "generators",
    name: "Generators",
    icon: "sparkles",
    description: "Create useful codes, content and other digital assets.",
    route: "/generators",
  },
];

// ─── Tools ─────────────────────────────────────────────────────────────────

export const tools: Tool[] = [
  // ── Calculators ────────────────────────────────────────────────────────
  {
    id: "calculator",
    name: "Calculator",
    description: "A standard calculator for everyday math.",
    category: "calculators",
    icon: "calculator",
    route: "/calculators/calculator",
    status: "coming-soon",
  },
  {
    id: "percentage-calculator",
    name: "Percentage Calculator",
    description: "Calculate percentages, increases and decreases.",
    category: "calculators",
    icon: "percent",
    route: "/calculators/percentage-calculator",
    status: "available",
  },
  {
    id: "age-calculator",
    name: "Age Calculator",
    description: "Calculate exact age from a date of birth.",
    category: "calculators",
    icon: "calendar",
    route: "/calculators/age-calculator",
    status: "available",
  },
  {
    id: "date-calculator",
    name: "Date Calculator",
    description: "Calculate date differences or add and subtract time.",
    category: "calculators",
    icon: "calendar-days",
    route: "/calculators/date-calculator",
    status: "available",
  },
  {
    id: "loan-calculator",
    name: "Loan Calculator",
    description: "Calculate loan payments, interest and amortization.",
    category: "calculators",
    icon: "landmark",
    route: "/calculators/loan-calculator",
    status: "coming-soon",
  },
  {
    id: "salary-calculator",
    name: "Salary Calculator",
    description: "Calculate net salary, deductions and taxes.",
    category: "calculators",
    icon: "coins",
    route: "/calculators/salary-calculator",
    status: "coming-soon",
  },
    {
      id: "unit-converter",
      name: "Unit Converter",
      description: "Convert between units of measurement.",
      category: "calculators",
      icon: "ruler",
      route: "/calculators/unit-converter",
      status: "available",
    },
    {
      id: "currency-converter",
      name: "Currency Converter",
      description: "Convert currencies using live exchange rates.",
      category: "calculators",
      icon: "arrow-left-right",
      route: "/calculators/currency-converter",
      status: "available",
    },

  // ── Developer ──────────────────────────────────────────────────────────
  {
    id: "json-formatter",
    name: "JSON Formatter & Validator",
    description: "Format, validate, minify and inspect JSON data.",
    category: "developer",
    icon: "braces",
    route: "/developer/json-formatter",
    status: "available",
  },
  {
    id: "password-generator",
    name: "Password Generator",
    description: "Generate strong and secure random passwords.",
    category: "developer",
    icon: "key",
    route: "/developer/password-generator",
    status: "available",
  },
  {
    id: "json-validator",
    name: "JSON Validator",
    description: "Validate JSON syntax and structure.",
    category: "developer",
    icon: "file-check",
    route: "/developer/json-validator",
    status: "coming-soon",
  },
  {
    id: "regex-tester",
    name: "Regex Tester",
    description: "Test and debug regular expressions with live matching and capture groups.",
    category: "developer",
    icon: "search",
    route: "/developer/regex-tester",
    status: "available",
  },
  {
    id: "jwt-decoder",
    name: "JWT Decoder",
    description: "Decode and inspect JSON Web Tokens.",
    category: "developer",
    icon: "key-round",
    route: "/developer/jwt-decoder",
    status: "available",
  },
  {
    id: "base64-encoder",
    name: "Base64 Encoder & Decoder",
    description: "Encode text to Base64 or decode Base64 into readable text.",
    category: "developer",
    icon: "binary",
    route: "/developer/base64-encoder-decoder",
    status: "available",
  },
  {
    id: "api-request-tester",
    name: "API Request Tester",
    description: "Send HTTP requests and inspect API responses directly from your browser.",
    category: "developer",
    icon: "network",
    route: "/developer/api-request-tester",
    status: "available",
  },
  {
    id: "url-encoder-decoder",
    name: "URL Encoder & Decoder",
    description: "Encode and decode URL text, query values and full URLs securely in the browser.",
    category: "developer",
    icon: "link-2",
    route: "/developer/url-encoder-decoder",
    status: "available",
  },
  {
    id: "uuid-generator",
    name: "UUID Generator",
    description: "Generate UUID v4 and v7 identifiers securely in your browser.",
    category: "developer",
    icon: "fingerprint",
    route: "/developer/uuid-generator",
    status: "available",
  },
  {
    id: "timestamp-converter",
    name: "Timestamp Converter",
    description: "Convert Unix timestamps and dates with seconds, milliseconds, and timezone support.",
    category: "developer",
    icon: "clock",
    route: "/developer/timestamp-converter",
    status: "available",
  },

  // ── Text ───────────────────────────────────────────────────────────────
  {
    id: "word-counter",
    name: "Word Counter",
    description: "Count words, characters and sentences in text.",
    category: "text",
    icon: "file-text",
    route: "/text/word-counter",
    status: "available",
  },
  {
    id: "character-counter",
    name: "Character Counter",
    description: "Count characters with and without spaces.",
    category: "text",
    icon: "type",
    route: "/text/character-counter",
    status: "coming-soon",
  },
  {
    id: "case-converter",
    name: "Text Case Converter",
    description: "Change text capitalization and naming formats.",
    category: "text",
    icon: "case-sensitive",
    route: "/text/case-converter",
    status: "available",
  },
  {
    id: "text-diff-checker",
    name: "Text Diff Checker",
    description: "Compare two text versions and highlight additions and removals.",
    category: "text",
    icon: "file-diff",
    route: "/text/diff-checker",
    status: "available",
  },
  {
    id: "text-formatter",
    name: "Text Formatter",
    description: "Format and clean up text content.",
    category: "text",
    icon: "align-left",
    route: "/text/text-formatter",
    status: "coming-soon",
  },
  {
    id: "slug-generator",
    name: "Slug Generator",
    description: "Generate URL-friendly slugs from text.",
    category: "text",
    icon: "link",
    route: "/text/slug-generator",
    status: "coming-soon",
  },
  {
    id: "markdown-editor",
    name: "Markdown Editor & Preview",
    description: "Write, edit, format, and preview Markdown documents in real time.",
    category: "text",
    icon: "file-code",
    route: "/text/markdown-editor",
    status: "available",
  },

  // ── Web ────────────────────────────────────────────────────────────────
  {
    id: "url-tools",
    name: "URL Tools",
    description: "Parse, encode and decode URLs.",
    category: "web",
    icon: "link-2",
    route: "/web/url-tools",
    status: "coming-soon",
  },
  {
    id: "meta-tag-generator",
    name: "Meta Tag Generator",
    description: "Generate HTML meta tags for SEO.",
    category: "web",
    icon: "tag",
    route: "/web/meta-tag-generator",
    status: "coming-soon",
  },
  {
    id: "sitemap-generator",
    name: "Sitemap Generator",
    description: "Generate XML sitemaps for websites.",
    category: "web",
    icon: "network",
    route: "/web/sitemap-generator",
    status: "coming-soon",
  },
  {
    id: "robots-txt",
    name: "Robots.txt",
    description: "Generate robots.txt files for search engines.",
    category: "web",
    icon: "bot",
    route: "/web/robots-txt",
    status: "coming-soon",
  },

  // ── Design ─────────────────────────────────────────────────────────────
  {
    id: "color-picker",
    name: "Color Picker",
    description: "Pick and explore colors visually.",
    category: "design",
    icon: "pipette",
    route: "/design/color-picker",
    status: "coming-soon",
  },
  {
    id: "color-converter",
    name: "Color Converter",
    description: "Convert and preview colors between HEX, RGB and HSL formats.",
    category: "design",
    icon: "palette",
    route: "/design/color-converter",
    status: "available",
  },
  {
    id: "gradient-generator",
    name: "Gradient Generator",
    description: "Create beautiful CSS gradients.",
    category: "design",
    icon: "layers",
    route: "/design/gradient-generator",
    status: "available",
  },
  {
    id: "grid-generator",
    name: "CSS Grid Generator",
    description: "Design grid layouts, configure tracks and gaps, and export CSS.",
    category: "design",
    icon: "layout-dashboard",
    route: "/design/grid-generator",
    status: "available",
  },
  {
    id: "box-shadow-generator",
    name: "Box Shadow Generator",
    description: "Create, preview and export layered CSS box shadows.",
    category: "design",
    icon: "layers",
    route: "/design/box-shadow-generator",
    status: "available",
  },
  {
    id: "flexbox-generator",
    name: "CSS Flexbox Generator",
    description: "Design flexible layouts, tweak item behavior, and export CSS.",
    category: "design",
    icon: "layout-dashboard",
    route: "/design/flexbox-generator",
    status: "available",
  },
  {
    id: "image-format-converter",
    name: "Image Format Converter",
    description: "Convert images between PNG, JPEG and WEBP formats locally in your browser.",
    category: "image-tools",
    icon: "image",
    route: "/image-tools/image-format-converter",
    status: "available",
  },
  {
    id: "image-compressor",
    name: "Image Compressor",
    description: "Compress, resize and convert images locally in your browser.",
    category: "image-tools",
    icon: "image",
    route: "/image-tools/image-compressor",
    status: "available",
  },
  {
    id: "image-resizer",
    name: "Image Resizer",
    description: "Resize images to custom dimensions, percentages, and preset sizes.",
    category: "image-tools",
    icon: "image",
    route: "/image-tools/image-resizer",
    status: "available",
  },
  {
    id: "image-cropper",
    name: "Image Cropper",
    description: "Crop images to custom dimensions and preset aspect ratios for social media, websites, profile pictures, and other uses.",
    category: "image-tools",
    icon: "crop",
    route: "/image-tools/image-cropper",
    status: "available",
  },
  {
    id: "image-to-base64",
    name: "Image to Base64 Converter",
    description: "Convert images into Base64 strings and Data URLs for HTML, CSS, JavaScript, JSON and Markdown.",
    category: "image-tools",
    icon: "binary",
    route: "/image-tools/image-to-base64",
    status: "available",
  },
  {
    id: "base64-to-image",
    name: "Base64 to Image Converter",
    description: "Decode Base64 data and Data URLs into PNG, JPEG, WEBP, GIF and SVG images, then inspect and download them.",
    category: "image-tools",
    icon: "image",
    route: "/image-tools/base64-to-image",
    status: "available",
  },
  {
    id: "image-to-pdf",
    name: "Image to PDF Converter",
    description: "Combine and convert images into a single multi-page PDF document entirely in your browser.",
    category: "image-tools",
    icon: "file-text",
    route: "/image-tools/image-to-pdf",
    status: "available",
  },
  {
    id: "pdf-to-image",
    name: "PDF to Image Converter",
    description: "Convert PDF pages into PNG or JPEG images, select pages, choose resolution, and download individually or as a ZIP.",
    category: "image-tools",
    icon: "file-image",
    route: "/image-tools/pdf-to-image",
    status: "available",
  },
  {
    id: "pdf-editor",
    name: "PDF Editor",
    description: "View and edit PDF documents by adding text, highlights, drawings, shapes, and images.",
    category: "pdf-tools",
    icon: "file-pen",
    route: "/pdf-tools/pdf-editor",
    status: "available",
  },
  {
    id: "pdf-merger",
    name: "PDF Merger",
    description: "Combine multiple PDF files into one document, arrange their order, select pages, and download the merged PDF.",
    category: "pdf-tools",
    icon: "file-check",
    route: "/pdf-tools/pdf-merger",
    status: "available",
  },
  {
    id: "pdf-splitter",
    name: "PDF Splitter",
    description: "Split PDF documents into individual pages or custom page ranges and download the resulting files.",
    category: "pdf-tools",
    icon: "scissors",
    route: "/pdf-tools/pdf-splitter",
    status: "available",
  },
  {
    id: "border-generator",
    name: "CSS Border Generator",
    description: "Customize border width, style, color, radius, and export CSS.",
    category: "design",
    icon: "palette",
    route: "/design/border-generator",
    status: "available",
  },
  {
    id: "css-transform-generator",
    name: "CSS Transform Generator",
    description: "Apply and preview CSS transforms, generate clean transform CSS.",
    category: "design",
    icon: "maximize2",
    route: "/design/transform-generator",
    status: "available",
  },
  {
    id: "svg-tools",
    name: "SVG Tools",
    description: "Optimize and convert SVG files.",
    category: "design",
    icon: "pen-tool",
    route: "/design/svg-tools",
    status: "coming-soon",
  },
  {
    id: "image-watermark",
    name: "Image Watermark Tool",
    description: "Add text or logo watermarks to images locally in your browser.",
    category: "image-tools",
    icon: "stamp",
    route: "/image-tools/image-watermark",
    status: "available",
  },
  {
    id: "image-metadata-viewer",
    name: "Image Metadata Viewer",
    description: "Inspect image properties and metadata locally in your browser. No uploads required.",
    category: "image-tools",
    icon: "file-image",
    route: "/image-tools/image-metadata-viewer",
    status: "available",
  },
  {
    id: "image-background-remover",
    name: "Image Background Remover",
    description: "Remove image backgrounds and create transparent images.",
    category: "image-tools",
    icon: "image",
    route: "/image-tools/background-remover",
    status: "available",
  },
  {
    id: "image-blur",
    name: "Image Blur Tool",
    description: "Blur entire images or selected areas with adjustable blur effects.",
    category: "image-tools",
    icon: "image",
    route: "/image-tools/image-blur",
    status: "available",
  },
  {
    id: "image-pixelate",
    name: "Image Pixelate Tool",
    description: "Pixelate entire images or selected areas to create mosaic effects and hide sensitive details.",
    category: "image-tools",
    icon: "image",
    route: "/image-tools/image-pixelate",
    status: "available",
  },
  {
    id: "image-color-picker",
    name: "Image Color Picker",
    description: "Extract colors from images, inspect pixel values, and generate reusable color palettes.",
    category: "image-tools",
    icon: "pipette",
    route: "/image-tools/image-color-picker",
    status: "available",
  },
  {
    id: "image-color-palette-generator",
    name: "Image Color Palette Generator",
    description: "Extract, customize, and export color palettes from images.",
    category: "image-tools",
    icon: "palette",
    route: "/image-tools/color-palette-generator",
    status: "available",
  },
  {
    id: "image-color-replacer",
    name: "Image Color Replacer",
    description: "Select and replace colors in images with adjustable matching tolerance and live preview.",
    category: "image-tools",
    icon: "image",
    route: "/image-tools/image-color-replacer",
    status: "available",
  },
  {
    id: "image-grayscale-converter",
    name: "Image Grayscale Converter",
    description: "Convert images into grayscale, black-and-white, or sepia with adjustable image controls.",
    category: "image-tools",
    icon: "image",
    route: "/image-tools/grayscale-converter",
    status: "available",
  },
  {
    id: "image-brightness-contrast-adjuster",
    name: "Image Brightness & Contrast Adjuster",
    description: "Adjust image brightness, contrast, exposure, shadows, highlights, and color appearance.",
    category: "image-tools",
    icon: "image",
    route: "/image-tools/brightness-contrast-adjuster",
    status: "available",
  },
  {
    id: "image-saturation-adjuster",
    name: "Image Saturation Adjuster",
    description: "Increase or decrease image saturation, adjust vibrance, and create natural or vivid color effects.",
    category: "image-tools",
    icon: "image",
    route: "/image-tools/saturation-adjuster",
    status: "available",
  },
  {
    id: "image-sharpening",
    name: "Image Sharpening Tool",
    description: "Sharpen soft or blurry images and enhance fine details with adjustable sharpening controls.",
    category: "image-tools",
    icon: "image",
    route: "/image-tools/image-sharpening",
    status: "available",
  },
  {
    id: "image-noise-reduction",
    name: "Image Noise Reduction Tool",
    description: "Reduce image grain, speckles, and unwanted noise while preserving details and edges.",
    category: "image-tools",
    icon: "image",
    route: "/image-tools/image-noise-reduction",
    status: "available",
  },
  {
    id: "image-vignette",
    name: "Image Vignette Effect Tool",
    description: "Add customizable dark or bright vignette effects with adjustable shape, position, and intensity.",
    category: "image-tools",
    icon: "image",
    route: "/image-tools/image-vignette",
    status: "available",
  },

  // ── Business ───────────────────────────────────────────────────────────
  {
    id: "invoice-generator",
    name: "Invoice Generator",
    description: "Create professional invoices quickly.",
    category: "business",
    icon: "receipt",
    route: "/business/invoice-generator",
    status: "coming-soon",
  },
  {
    id: "receipt-generator",
    name: "Receipt Generator",
    description: "Generate receipts for transactions.",
    category: "business",
    icon: "receipt-text",
    route: "/business/receipt-generator",
    status: "coming-soon",
  },
  {
    id: "quotation-generator",
    name: "Quotation Generator",
    description: "Create price quotations for clients.",
    category: "business",
    icon: "file-spreadsheet",
    route: "/business/quotation-generator",
    status: "coming-soon",
  },
  {
    id: "expense-tracker",
    name: "Expense Tracker",
    description: "Track and manage your expenses.",
    category: "business",
    icon: "wallet",
    route: "/business/expense-tracker",
    status: "coming-soon",
  },
  {
    id: "profit-calculator",
    name: "Profit Calculator",
    description: "Calculate profit margins and markup.",
    category: "business",
    icon: "trending-up",
    route: "/business/profit-calculator",
    status: "coming-soon",
  },
  {
    id: "inventory",
    name: "Inventory",
    description: "Manage product inventory and stock.",
    category: "business",
    icon: "package",
    route: "/business/inventory",
    status: "coming-soon",
  },

  // ── Ghana ──────────────────────────────────────────────────────────────
  {
    id: "momo-tools",
    name: "MoMo Tools",
    description: "Mobile Money fee calculators and tools.",
    category: "ghana",
    icon: "smartphone",
    route: "/ghana/momo-tools",
    status: "coming-soon",
  },
  {
    id: "vat-calculator",
    name: "VAT Calculator",
    description: "Calculate Ghana VAT and taxes.",
    category: "ghana",
    icon: "building-2",
    route: "/ghana/vat-calculator",
    status: "coming-soon",
  },
  {
    id: "ghana-salary-calculator",
    name: "Salary Calculator",
    description: "Calculate Ghana SSNIT, tax and net salary.",
    category: "ghana",
    icon: "coins",
    route: "/ghana/salary-calculator",
    status: "coming-soon",
  },
  {
    id: "ghanapost-gps",
    name: "GhanaPost GPS",
    description: "Look up GhanaPost GPS digital addresses.",
    category: "ghana",
    icon: "navigation",
    route: "/ghana/ghanapost-gps",
    status: "coming-soon",
  },
  {
    id: "cedi-converter",
    name: "Cedi Converter",
    description: "Convert Ghana Cedi to other currencies.",
    category: "ghana",
    icon: "arrow-left-right",
    route: "/ghana/cedi-converter",
    status: "coming-soon",
  },

  // ── AI ─────────────────────────────────────────────────────────────────
  {
    id: "ai-summarizer",
    name: "AI Summarizer",
    description: "Summarize long text using AI.",
    category: "ai",
    icon: "file-signature",
    route: "/ai/ai-summarizer",
    status: "coming-soon",
  },
  {
    id: "ai-cv-builder",
    name: "AI CV Builder",
    description: "Build professional CVs with AI assistance.",
    category: "ai",
    icon: "user-check",
    route: "/ai/ai-cv-builder",
    status: "coming-soon",
  },
  {
    id: "ai-content-writer",
    name: "AI Content Writer",
    description: "Generate content using AI.",
    category: "ai",
    icon: "pen",
    route: "/ai/ai-content-writer",
    status: "coming-soon",
  },
  {
    id: "ai-code-explainer",
    name: "AI Code Explainer",
    description: "Explain code using AI.",
    category: "ai",
    icon: "cpu",
    route: "/ai/ai-code-explainer",
    status: "coming-soon",
  },
  {
    id: "qr-code-generator",
    name: "QR Code Generator",
    description: "Generate customizable, downloadable QR codes for URLs, text, contacts, Wi-Fi networks and more.",
    category: "generators",
    icon: "qr-code",
    route: "/generators/qr-code-generator",
    status: "available",
  },
  {
    id: "barcode-generator",
    name: "Barcode Generator",
    description: "Generate customizable, downloadable barcodes for product labels, inventory, retail and business applications.",
    category: "generators",
    icon: "tag",
    route: "/generators/barcode-generator",
    status: "available",
  },
  {
    id: "qr-code-scanner",
    name: "QR Code Scanner",
    description: "Scan QR codes using a device camera or uploaded images and display the decoded content.",
    category: "generators",
    icon: "qr-code",
    route: "/generators/qr-code-scanner",
    status: "available",
  },
  {
    id: "barcode-scanner",
    name: "Barcode Scanner",
    description: "Scan and decode supported barcodes using a device camera or uploaded images.",
    category: "generators",
    icon: "tag",
    route: "/generators/barcode-scanner",
    status: "available",
  },
];

// ─── Helper Functions ──────────────────────────────────────────────────────

export function getToolsByCategory(categoryId: string): Tool[] {
  return tools.filter((tool) => tool.category === categoryId);
}

export function getCategoryById(categoryId: string): Category | undefined {
  return categories.find((cat) => cat.id === categoryId);
}

export function getToolById(toolId: string): Tool | undefined {
  return tools.find((tool) => tool.id === toolId);
}

export function getToolByRoute(route: string): Tool | undefined {
  return tools.find((tool) => tool.route === route);
}

export function searchTools(query: string): Tool[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  return tools.filter(
    (tool) =>
      tool.name.toLowerCase().includes(q) ||
      tool.description.toLowerCase().includes(q) ||
      tool.category.toLowerCase().includes(q)
  );
}

export function getToolCount(): number {
  return tools.length;
}

export function getCategoryCount(): number {
  return categories.length;
}

export function getToolCountByCategory(categoryId: string): number {
  return tools.filter((tool) => tool.category === categoryId).length;
}

export function getComingSoonCount(): number {
  return tools.filter((tool) => tool.status === "coming-soon").length;
}

export function getAvailableCount(): number {
  return tools.filter((tool) => tool.status === "available").length;
}


