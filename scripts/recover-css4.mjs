import fs from "fs";

const p =
  "C:/Users/SARAVANAN/.cursor/projects/d-MMM-AI-Affiliate/agent-transcripts/e53fe381-7b88-443a-897b-06d6d31197cb/e53fe381-7b88-443a-897b-06d6d31197cb.jsonl";
const text = fs.readFileSync(p, "utf8");

// Look for tool results that contain full index.css content via Read
const markers = [
  'apps\\\\web\\\\src\\\\index.css',
  'apps/web/src/index.css',
];

// Find largest occurrence of content that starts with @import "tailwindcss" and includes sales-mock-tilt
const re = /@import "tailwindcss";[\s\S]{500,30000}?sales-mock-tilt[\s\S]{100,5000}?sales-marquee-track[\s\S]{50,5000}?}/g;

let best = "";
let m;
const candidates = [];
while ((m = re.exec(text)) !== null) {
  candidates.push(m[0].length);
  if (m[0].length > best.length) best = m[0];
}
console.log("regex candidates", candidates.slice(-10), "best", best.length);

// Also try unescaping from jsonl lines that mention sales-mock-tilt near index.css writes via StrReplace
const tilt = text.lastIndexOf("sales-mock-tilt");
// walk backward for @import
let start = text.lastIndexOf('@import \\"tailwindcss\\"', tilt);
if (start < 0) start = text.lastIndexOf('@import "tailwindcss"', tilt);
console.log("start near tilt", start, "tilt", tilt);

if (start >= 0 && tilt > start) {
  // This might be in a Read result - extract until we hit a JSON boundary
  let chunk = text.slice(start, Math.min(text.length, start + 25000));
  // Unescape if needed
  if (chunk.includes("\\n")) {
    chunk = chunk
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t")
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, "\\");
  }
  // Trim to last closing brace of media query / layer
  const endMarkers = ["sales-marquee-track", "@media (prefers-reduced-motion"];
  console.log("chunk has outfit", chunk.includes("Outfit"));
  console.log("chunk has medlio", chunk.includes("Medlio"));
  console.log("len", chunk.length);
  console.log(chunk.slice(0, 200));
  console.log("---tail---");
  console.log(chunk.slice(-400));
  fs.writeFileSync("d:/MMM/AI Affiliate/scripts/css-chunk.txt", chunk);
}
