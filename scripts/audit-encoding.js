const fs = require("fs");
const path = require("path");

// Mojibake patterns: UTF-8 bytes interpreted as Latin-1 then re-encoded as UTF-8
// Common double-encoding mappings
const MOJIBAKE_MAP = {
  // Em dash — (U+2014): UTF-8 E2 80 94 → latin1 â € „ → re-encoded â€”
  "â€”": "\u2014",
  // Ellipsis … (U+2026): UTF-8 E2 80 A6 → latin1 â € ¦ → re-encoded â€¦
  "â€¦": "\u2026",
  // ü (U+00FC): UTF-8 C3 BC → latin1 Â ¼ → re-encoded Ã¼... but we seeأ¼
  // Actually أ¼ is Arabic Alef (U+0627) + quarter (U+00BC)? No.
  // Let's handle the specific patterns we see
};

// Let's detect: any non-ASCII sequence that looks like double-encoding
// We'll scan for bytes > 127 that form known mojibake

const DICT_DIR = path.join(process.cwd(), "src/i18n/dictionaries");
const OTHER_FILES = [
  path.join(process.cwd(), "src/i18n/teacher-dictionaries.ts"),
  path.join(process.cwd(), "src/i18n/student-dictionaries.ts"),
  path.join(process.cwd(), "src/i18n/admin-dictionaries.ts"),
  path.join(process.cwd(), "src/i18n/notification-translations.ts"),
];

// Known mojibake → correct mappings (based on observed patterns)
const FIXES = {
  "â€”": "\u2014",    // em dash
  "â€¦": "\u2026",    // ellipsis
  "أ¼": "\u00FC",     // ü
  "أ¤": "\u00E4",     // ä
  "أ©": "\u00E9",     // é
  "أ ": "\u00E0",     // à
  "أ¶": "\u00F6",     // ö
  "أ¸": "\u00E7",     // ç
  "أ¨": "\u00E8",     // è
  "أ´": "\u00F4",     // ô
  "أ²": "\u00B2",     // superscript 2
  "â‚‚": "\u2082",    // subscript 2 (log₂) - context dependent
  "Â·": "\u00B7",     // middle dot
  "آ·": "\u00B7",     // middle dot (corrupted Â·)
  "â‚¬": "\u20AC",    // euro sign
  "أ®": "\u00EE",     // î
  "أ‰": "\u00C9",     // É
  "أ€": "\u00C0",     // À
  "أھ": "\u00EA",     // ê
  "أ„": "\u00C4",     // Ä
  "أœ": "\u00DC",     // Ü
  "أں": "\u00DF",     // ß
  "أ¢": "\u00E2",     // â
  "أ§": "\u00E7",     // ç
};

function findMojibake(text, filePath) {
  const results = [];
  const lines = text.split("\n");
  lines.forEach((line, idx) => {
    Object.keys(FIXES).forEach((pattern) => {
      let pos = 0;
      while ((pos = line.indexOf(pattern, pos)) !== -1) {
        results.push({
          file: filePath,
          line: idx + 1,
          pattern,
          correct: FIXES[pattern],
          context: line.slice(Math.max(0, pos - 40), pos + 40 + pattern.length),
        });
        pos += 1;
      }
    });
  });
  return results;
}

function scanDir(dir) {
  let results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results = results.concat(scanDir(fullPath));
    } else if (entry.name.endsWith(".ts")) {
      const text = fs.readFileSync(fullPath, "utf8");
      results = results.concat(findMojibake(text, fullPath));
    }
  }
  return results;
}

let allResults = scanDir(DICT_DIR);
for (const f of OTHER_FILES) {
  if (fs.existsSync(f)) {
    const text = fs.readFileSync(f, "utf8");
    allResults = allResults.concat(findMojibake(text, f));
  }
}

console.log(`\n=== MOJIBAKE AUDIT: ${allResults.length} occurrences found ===\n`);
const byFile = {};
allResults.forEach((r) => {
  if (!byFile[r.file]) byFile[r.file] = [];
  byFile[r.file].push(r);
});

Object.keys(byFile).forEach((file) => {
  console.log(`\n--- ${file} (${byFile[file].length}) ---`);
  byFile[file].forEach((r) => {
    console.log(`  Line ${r.line}: "${r.pattern}" → "${r.correct}"`);
    console.log(`    ...${r.context}...`);
  });
});

// Count by pattern type
const byPattern = {};
allResults.forEach((r) => {
  byPattern[r.pattern] = (byPattern[r.pattern] || 0) + 1;
});
console.log(`\n=== BY PATTERN ===`);
Object.entries(byPattern).forEach(([p, c]) => {
  console.log(`  "${p}" → "${FIXES[p]}": ${c} occurrences`);
});
