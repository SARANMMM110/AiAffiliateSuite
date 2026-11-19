import fs from "fs";

const p =
  "C:/Users/SARAVANAN/.cursor/projects/d-MMM-AI-Affiliate/agent-transcripts/e53fe381-7b88-443a-897b-06d6d31197cb/e53fe381-7b88-443a-897b-06d6d31197cb.jsonl";
const lines = fs.readFileSync(p, "utf8").split("\n");

// Collect Read tool outputs that look like numbered CSS for index.css
const chunks = [];
for (let li = 0; li < lines.length; li++) {
  const line = lines[li];
  if (!line.includes("tool_result") && !line.includes('"type":"tool_result"')) continue;
  // unescape quickly check
  if (!line.includes("sales-mock-tilt") && !line.includes("Medlio-matched") && !line.includes("@keyframes toast-in")) continue;
  if (!line.includes("     1|") && !line.includes("\\n     1|") && !line.includes("@import")) {
    // may still be useful
  }
  const un = line
    .replace(/\\n/g, "\n")
    .replace(/\\t/g, "\t")
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, "\\");

  // Extract numbered file content pattern: "   123|content"
  const numbered = [];
  for (const part of un.split("\n")) {
    const m = part.match(/^\s*(\d+)\|(.*)$/);
    if (m) numbered.push({ n: Number(m[1]), t: m[2] });
  }
  if (numbered.length < 20) continue;
  const hasImport = numbered.some((x) => x.t.includes("@import"));
  const hasSales = numbered.some((x) => x.t.includes("sales-"));
  const maxN = Math.max(...numbered.map((x) => x.n));
  chunks.push({
    li,
    count: numbered.length,
    maxN,
    hasImport,
    hasSales,
    first: numbered[0]?.n,
    last: numbered[numbered.length - 1]?.n,
  });
}

chunks.sort((a, b) => b.maxN - a.maxN);
console.log("top chunks", chunks.slice(0, 15));

// Rebuild map of line number -> content from best overlapping reads near Flowly era
const map = new Map();
for (let li = 0; li < lines.length; li++) {
  const line = lines[li];
  if (!line.includes("sales-mock-tilt") && !line.includes("Medlio-matched") && !line.includes("@keyframes toast-in") && !line.includes("auth-rise")) continue;
  const un = line
    .replace(/\\n/g, "\n")
    .replace(/\\t/g, "\t")
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, "\\");
  const rows = [];
  for (const part of un.split("\n")) {
    const m = part.match(/^\s*(\d+)\|(.*)$/);
    if (m) rows.push({ n: Number(m[1]), t: m[2] });
  }
  if (rows.length < 30) continue;
  // Prefer later lines (overwrite earlier)
  for (const r of rows) {
    // Keep latest occurrence (higher li wins)
    map.set(r.n, { t: r.t, li });
  }
}

const maxLine = Math.max(...map.keys());
console.log("reconstructed max line", maxLine, "lines", map.size);

let out = "";
let missing = [];
for (let i = 1; i <= maxLine; i++) {
  if (!map.has(i)) {
    missing.push(i);
    out += "\n";
    continue;
  }
  out += map.get(i).t + "\n";
}
console.log("missing count", missing.length, missing.slice(0, 40));
fs.writeFileSync("d:/MMM/AI Affiliate/scripts/css-rebuilt.txt", out);
console.log("wrote css-rebuilt.txt", out.length);
console.log(out.slice(0, 300));
console.log("---");
console.log(out.slice(-500));
