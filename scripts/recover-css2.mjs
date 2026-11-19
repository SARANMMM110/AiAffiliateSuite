import fs from "fs";

const p =
  "C:/Users/SARAVANAN/.cursor/projects/d-MMM-AI-Affiliate/agent-transcripts/e53fe381-7b88-443a-897b-06d6d31197cb/e53fe381-7b88-443a-897b-06d6d31197cb.jsonl";
const text = fs.readFileSync(p, "utf8");

// Find latest Medlio index.css theme snippet
const needle = "Medlio-matched premium SaaS system";
const idx = text.lastIndexOf(needle);
console.log("medlio idx", idx);

// Pull a large window after Medlio from a Write/strreplace that includes sales-page
const salesIdx = text.lastIndexOf(".sales-mock-tilt");
console.log("sales-mock-tilt idx", salesIdx);

// Extract from an assistant message that had full utilities - search for sales-marquee-track definition
const m = text.lastIndexOf(".sales-marquee-track");
console.log("marquee idx", m);
console.log(text.slice(m, m + 800));
