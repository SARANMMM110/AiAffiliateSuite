import fs from "fs";

const p =
  "C:/Users/SARAVANAN/.cursor/projects/d-MMM-AI-Affiliate/agent-transcripts/e53fe381-7b88-443a-897b-06d6d31197cb/e53fe381-7b88-443a-897b-06d6d31197cb.jsonl";
const lines = fs.readFileSync(p, "utf8").split(/\n/);
let best = null;

function walk(node, out = []) {
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    for (const item of node) walk(item, out);
    return out;
  }
  if (
    typeof node.path === "string" &&
    node.path.replace(/\\/g, "/").endsWith("apps/web/src/index.css") &&
    typeof node.contents === "string" &&
    node.contents.includes("@import")
  ) {
    out.push(node.contents);
  }
  if (node.name === "Write" && node.input) walk(node.input, out);
  if (node.message?.content) walk(node.message.content, out);
  for (const v of Object.values(node)) {
    if (v && typeof v === "object") walk(v, out);
  }
  return out;
}

for (const line of lines) {
  if (!line.includes("index.css") || !line.includes("@import")) continue;
  try {
    const j = JSON.parse(line);
    const found = walk(j);
    for (const c of found) {
      if (!best || c.length > best.length) best = c;
    }
  } catch {
    // ignore
  }
}

if (!best) {
  console.error("not found");
  process.exit(1);
}
fs.writeFileSync("d:/MMM/AI Affiliate/apps/web/src/index.css.recovered", best);
console.log("recovered bytes", best.length);
console.log(best.slice(0, 200));
