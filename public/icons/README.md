# Learnix PWA Icon Requirements

## Required Icon Assets

The following icon files are required in `/public/icons/` for the PWA to be fully installable:

| File                        | Size    | Purpose                                  |
| --------------------------- | ------- | ---------------------------------------- |
| `icon-192x192.png`          | 192×192 | Standard PWA icon (Android/Chrome)       |
| `icon-512x512.png`          | 512×512 | Standard PWA icon (high-res)             |
| `icon-512x512-maskable.png` | 512×512 | Maskable icon for Android adaptive icons |
| `apple-touch-icon.png`      | 180×180 | iOS home screen icon                     |

## Design Guidelines

- **Source**: Use the existing Learnix logo (`/public/logo-light.png` and `/public/logo-dark.png`)
- **Colors**:
  - Primary brand: `#20B89A` (emerald green)
  - Accent: `#C99A22` (metallic gold)
  - Light background: `#F4F1E7`
  - Dark background: `#0a1f1d`
- **Style**: Square icons with safe zone for maskable icon (minimum 40% center area)
- **Format**: PNG with transparency support

## Generation Instructions

### Option 1: Online Tools (Recommended)

1. Use [PWA Asset Generator](https://pwa-asset-generator.vercel.app/)
2. Upload `logo-light.png` or `logo-dark.png`
3. Configure:
   - Background color: `#20B89A` (brand primary)
   - Theme color: `#20B89A`
   - Generate all required sizes
4. Download and place in `/public/icons/`

### Option 2: CLI Tools

```bash
# Using pwa-asset-generator
npx pwa-asset-generator public/logo-light.png public/icons \
  --background "#20B89A" \
  --theme-color "#20B89A" \
  --manifest public/manifest.webmanifest \
  --icon-only \
  --favicon \
  --apple-touch-icon

# Or using sharp (Node.js)
# See generate-icons.js script
```

### Option 3: Manual (Design Tools)

1. Open logo in Figma/Sketch/Photoshop
2. Create 512×512 artboard with `#20B89A` background
3. Center logo with appropriate padding (safe zone: 204×204 center for maskable)
4. Export at 192×192, 512×512, and 180×180 (Apple)
5. For maskable: ensure logo fits in 40% center circle (204×204)

## Icon Specifications

### icon-192x192.png (Standard)

- 192×192 pixels
- Full bleed design
- Transparent or brand background

### icon-512x512.png (High-res)

- 512×512 pixels
- Full bleed design
- Used for splash screens

### icon-512x512-maskable.png (Maskable)

- 512×512 pixels
- **Critical**: Logo must fit within 40% center safe zone (204×204px circle)
- Android will crop to various shapes (circle, squircle, rounded square)
- Test with [Maskable Icon Validator](https://maskable.app/editor)

### apple-touch-icon.png (iOS)

- 180×180 pixels
- No transparency (iOS adds rounded corners)
- Solid background color `#20B89A`
- Logo centered with padding

## Verification Checklist

- [ ] All 4 icon files exist in `/public/icons/`
- [ ] Icons load without 404 errors
- [ ] Manifest references correct paths
- [ ] Maskable icon passes validator
- [ ] Icons look good on light and dark backgrounds
- [ ] Brand colors are consistent
- [ ] Logo proportions preserved

## Current Status

**PLACEHOLDER FILES CREATED** - Replace with actual generated icons before production deployment.

The manifest.ts references these paths:

- `/icons/icon-192x192.png`
- `/icons/icon-512x512.png`
- `/icons/icon-512x512-maskable.png`
- `/icons/apple-touch-icon.png`

## Quick Generation Script

Create `generate-icons.js` in project root:

```javascript
const sharp = require("sharp");
const fs = require("fs");
const path = require("path");

async function generateIcons() {
  const input = path.join(__dirname, "public/logo-light.png");
  const outputDir = path.join(__dirname, "public/icons");

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // Standard icons
  await sharp(input)
    .resize(192, 192, { fit: "contain", background: "#20B89A" })
    .png()
    .toFile(path.join(outputDir, "icon-192x192.png"));

  await sharp(input)
    .resize(512, 512, { fit: "contain", background: "#20B89A" })
    .png()
    .toFile(path.join(outputDir, "icon-512x512.png"));

  // Maskable - with safe zone padding
  await sharp(input)
    .resize(204, 204, { fit: "inside" })
    .extend({
      top: 154,
      bottom: 154,
      left: 154,
      right: 154,
      background: "#20B89A",
    })
    .png()
    .toFile(path.join(outputDir, "icon-512x512-maskable.png"));

  // Apple touch icon
  await sharp(input)
    .resize(180, 180, { fit: "contain", background: "#20B89A" })
    .png()
    .toFile(path.join(outputDir, "apple-touch-icon.png"));

  console.log("PWA icons generated successfully!");
}

generateIcons().catch(console.error);
```

Run with: `node generate-icons.js` (requires `sharp` package)
