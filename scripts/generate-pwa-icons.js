const sharp = require("sharp");
const fs = require("fs");
const path = require("path");

const projectRoot = path.join(__dirname, "..");
const iconsDir = path.join(projectRoot, "public", "icons");
const svgPath = path.join(iconsDir, "icon-source.svg");

// Read the SVG source
const svgBuffer = fs.readFileSync(svgPath);

async function generateIcons() {
  console.log("Generating PWA icons from SVG source...\n");

  // 1. icon-192x192.png (standard, purpose: any)
  await sharp(svgBuffer)
    .resize(192, 192, { fit: "cover" })
    .png()
    .toFile(path.join(iconsDir, "icon-192x192.png"));
  console.log("✓ icon-192x192.png (192x192)");

  // 2. icon-512x512.png (standard, purpose: any)
  await sharp(svgBuffer)
    .resize(512, 512, { fit: "cover" })
    .png()
    .toFile(path.join(iconsDir, "icon-512x512.png"));
  console.log("✓ icon-512x512.png (512x512)");

  // 3. icon-512x512-maskable.png (maskable, purpose: maskable)
  // For maskable, we need the logo to fit in the 40% safe zone (center 204px radius)
  // The SVG is 512x512 with text that may extend beyond safe zone
  // We'll create a version with more padding
  const maskableSvg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">
      <circle cx="256" cy="256" r="256" fill="#20B89A"/>
      <text x="256" y="280" font-family="system-ui, -apple-system, sans-serif" font-size="72" font-weight="800" fill="white" text-anchor="middle" letter-spacing="-1.5">Learnix</text>
      <rect x="176" y="320" width="160" height="5" rx="2.5" fill="#C99A22"/>
    </svg>
  `;
  await sharp(Buffer.from(maskableSvg))
    .resize(512, 512, { fit: "cover" })
    .png()
    .toFile(path.join(iconsDir, "icon-512x512-maskable.png"));
  console.log("✓ icon-512x512-maskable.png (512x512, maskable safe zone)");

  // 4. apple-touch-icon.png (180x180, opaque background for iOS)
  await sharp(svgBuffer)
    .resize(180, 180, { fit: "cover" })
    .png()
    .toFile(path.join(iconsDir, "apple-touch-icon.png"));
  console.log("✓ apple-touch-icon.png (180x180)");

  // Validate all generated files
  console.log("\nValidating generated icons...");
  const files = [
    "icon-192x192.png",
    "icon-512x512.png",
    "icon-512x512-maskable.png",
    "apple-touch-icon.png",
  ];

  for (const file of files) {
    const filePath = path.join(iconsDir, file);
    const stats = fs.statSync(filePath);
    const buffer = fs.readFileSync(filePath);

    // Check PNG signature
    const isPng =
      buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;

    // Get dimensions using sharp
    const metadata = await sharp(filePath).metadata();

    console.log(
      `${file}: ${metadata.width}x${metadata.height}, ${stats.size} bytes, PNG: ${isPng ? "✓" : "✗"}`,
    );

    if (!isPng) {
      console.error(`  ERROR: ${file} is not a valid PNG!`);
      process.exit(1);
    }
    if (stats.size === 0) {
      console.error(`  ERROR: ${file} is empty!`);
      process.exit(1);
    }
  }

  console.log("\n✅ All icons generated and validated successfully!");
}

generateIcons().catch((err) => {
  console.error("Error generating icons:", err);
  process.exit(1);
});
