import fs from "node:fs";

const path = "prisma/schema.prisma";
let s = fs.readFileSync(path, "utf8");

/** Fields that routinely exceed MySQL varchar(191). */
const TEXT_FIELDS = [
  "description",
  "htmlContent",
  "textContent",
  "previewText",
  "physicalAddress",
  "errorMessage",
  "lastError",
  "script",
  "content",
  "productDescription",
  "promotionalNotes",
  "primaryMessage",
  "notes",
  "extractionNotes",
  "targetAudience",
  "shortDescription",
  "detailedDescription",
  "instructions",
  "consentStatement",
  "productSummary",
  "narrationText",
  "imagePrompt",
  "successMessage",
  "excludedReason",
];

for (const field of TEXT_FIELDS) {
  // Optional String?
  s = s.replace(
    new RegExp(`(\\b${field}\\s+String\\?)(?!\\s+@db\\.)`, "g"),
    `$1 @db.Text`,
  );
  // Required String (not followed by @ already on same token area)
  s = s.replace(
    new RegExp(`(\\b${field}\\s+String)(?!\\?)(?!\\s+@db\\.)`, "g"),
    `$1 @db.Text`,
  );
}

// Ensure we didn't double-annotate
s = s.replace(/@db\.Text(\s+@db\.Text)+/g, "@db.Text");

fs.writeFileSync(path, s, "utf8");
console.log("annotated text fields");
console.log(
  "htmlContent Text count",
  (s.match(/htmlContent\s+String\s+@db\.Text/g) || []).length,
);
