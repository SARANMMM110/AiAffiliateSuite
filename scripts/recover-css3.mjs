import fs from "fs";

const p =
  "C:/Users/SARAVANAN/.cursor/projects/d-MMM-AI-Affiliate/agent-transcripts/e53fe381-7b88-443a-897b-06d6d31197cb/e53fe381-7b88-443a-897b-06d6d31197cb.jsonl";
const text = fs.readFileSync(p, "utf8");

// Find Write to index.css that contains Medlio + sales-mock-tilt (full modern file)
const marker = '"path":"d:\\\\MMM\\\\AI Affiliate\\\\apps\\\\web\\\\src\\\\index.css"';
let pos = 0;
const hits = [];
while (true) {
  const i = text.indexOf(marker, pos);
  if (i < 0) break;
  hits.push(i);
  pos = i + 1;
}
console.log("write hits", hits.length);

for (const i of hits) {
  const start = text.indexOf('"contents":"', i);
  if (start < 0 || start - i > 200) continue;
  let j = start + '"contents":"'.length;
  let out = "";
  while (j < text.length) {
    const c = text[j];
    if (c === '"') {
      const prev = text[j - 1];
      if (prev === "\\") {
        // count backslashes
        let bs = 0;
        for (let k = j - 1; k >= 0 && text[k] === "\\"; k--) bs++;
        if (bs % 2 === 1) {
          out += c;
          j++;
          continue;
        }
      }
      break;
    }
    if (c === "\\" && j + 1 < text.length) {
      const n = text[j + 1];
      if (n === "n") {
        out += "\n";
        j += 2;
        continue;
      }
      if (n === "t") {
        out += "\t";
        j += 2;
        continue;
      }
      if (n === '"' || n === "\\") {
        out += n;
        j += 2;
        continue;
      }
      if (n === "r") {
        j += 2;
        continue;
      }
    }
    out += c;
    j++;
  }
  const hasMedlio = out.includes("Medlio");
  const hasTilt = out.includes("sales-mock-tilt");
  const hasOutfit = out.includes("Outfit");
  console.log({
    i,
    len: out.length,
    hasMedlio,
    hasTilt,
    hasOutfit,
    head: out.slice(0, 80).replace(/\n/g, " "),
  });
  if (hasMedlio && out.length > 8000) {
    fs.writeFileSync("d:/MMM/AI Affiliate/apps/web/src/index.css", out);
    console.log("RESTORED full", out.length);
  }
}
