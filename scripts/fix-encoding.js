const fs = require("fs");
const path = require("path");

// Mojibake → correct mappings (double-encoding: UTF-8 → Latin-1 → UTF-8)
// All patterns verified against observed corruption
const FIXES = {
  "â€”": "\u2014",   // em dash
  "â€¦": "\u2026",   // ellipsis
  "أ¼": "\u00FC",    // ü
  "أ¤": "\u00E4",    // ä
  "أ©": "\u00E9",    // é
  "أ ": "\u00E0",    // à
  "أ¶": "\u00F6",    // ö
  "أ¸": "\u00E7",    // ç
  "أ¨": "\u00E8",    // è
  "أ´": "\u00F4",    // ô
  "أ²": "\u00B2",    // superscript 2
  "â‚‚": "\u2082",   // subscript 2 (log₂)
  "آ·": "\u00B7",    // middle dot (corrupted Â·)
  "أ®": "\u00EE",    // î
  "أ‰": "\u00C9",    // É
  "أ€": "\u00C0",    // À
  "أھ": "\u00EA",    // ê
  "أ„": "\u00C4",    // Ä
  "أœ": "\u00DC",    // Ü
  "أں": "\u00DF",    // ß
  "أ¢": "\u00E2",    // â
  "أ§": "\u00E7",    // ç
};

const FILES = [
  path.join(process.cwd(), "src/i18n/dictionaries/en.ts"),
  path.join(process.cwd(), "src/i18n/dictionaries/de.ts"),
  path.join(process.cwd(), "src/i18n/dictionaries/it.ts"),
  path.join(process.cwd(), "src/i18n/dictionaries/fr.ts"),
  // ar.ts was rewritten from scratch - verify separately but include for safety
  path.join(process.cwd(), "src/i18n/dictionaries/ar.ts"),
  path.join(process.cwd(), "src/i18n/teacher-dictionaries.ts"),
  path.join(process.cwd(), "src/i18n/student-dictionaries.ts"),
  path.join(process.cwd(), "src/i18n/admin-dictionaries.ts"),
  path.join(process.cwd(), "src/i18n/notification-translations.ts"),
];

let totalFixed = 0;
const byFile = {};

for (const file of FILES) {
  if (!fs.existsSync(file)) continue;
  let text = fs.readFileSync(file, "utf8");
  const original = text;
  let count = 0;

  Object.keys(FIXES).forEach((pattern) => {
    const regex = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g");
    const matches = text.match(regex);
    if (matches) {
      count += matches.length;
      text = text.replace(regex, FIXES[pattern]);
    }
  });

  if (text !== original) {
    fs.writeFileSync(file, text, "utf8");
    byFile[file] = count;
    totalFixed += count;
    console.log(`Fixed ${count} occurrences in ${file}`);
  } else {
    console.log(`No changes needed: ${file}`);
  }
}

console.log(`\n=== TOTAL: ${totalFixed} mojibake occurrences fixed across ${Object.keys(byFile).length} files ===`);
