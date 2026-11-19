import fs from "fs";

const p =
  "C:/Users/SARAVANAN/.cursor/projects/d-MMM-AI-Affiliate/agent-transcripts/e53fe381-7b88-443a-897b-06d6d31197cb/e53fe381-7b88-443a-897b-06d6d31197cb.jsonl";

function unescapeJsonString(s) {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "\\" && i + 1 < s.length) {
      const n = s[i + 1];
      if (n === "n") {
        out += "\n";
        i++;
        continue;
      }
      if (n === "t") {
        out += "\t";
        i++;
        continue;
      }
      if (n === "r") {
        i++;
        continue;
      }
      if (n === '"' || n === "\\") {
        out += n;
        i++;
        continue;
      }
      if (n === "u" && i + 5 < s.length) {
        out += String.fromCharCode(parseInt(s.slice(i + 2, i + 6), 16));
        i += 5;
        continue;
      }
    }
    out += c;
  }
  return out;
}

function extractStringField(objText, field) {
  const key = `"${field}":"`;
  const start = objText.indexOf(key);
  if (start < 0) return null;
  let i = start + key.length;
  let raw = "";
  while (i < objText.length) {
    const c = objText[i];
    if (c === "\\") {
      raw += c + (objText[i + 1] ?? "");
      i += 2;
      continue;
    }
    if (c === '"') break;
    raw += c;
    i++;
  }
  return unescapeJsonString(raw);
}

const text = fs.readFileSync(p, "utf8");
const lines = text.split("\n");

let content = null;
const ops = [];

for (let li = 0; li < lines.length; li++) {
  const line = lines[li];
  if (!line.includes("apps\\\\web\\\\src\\\\index.css") && !line.includes("apps/web/src/index.css"))
    continue;
  if (!line.includes('"name":"Write"') && !line.includes('"name":"StrReplace"')) continue;

  // Find each tool_use block for index.css in this line
  let searchFrom = 0;
  while (true) {
    const wu = line.indexOf('"name":"Write"', searchFrom);
    const su = line.indexOf('"name":"StrReplace"', searchFrom);
    let idx = -1;
    let kind = null;
    if (wu >= 0 && (su < 0 || wu < su)) {
      idx = wu;
      kind = "Write";
    } else if (su >= 0) {
      idx = su;
      kind = "StrReplace";
    } else break;
    searchFrom = idx + 1;

    const inputStart = line.indexOf('"input":{', idx);
    if (inputStart < 0 || inputStart - idx > 80) continue;
    // crude: take until matching close of input — use path check first
    const pathChunk = line.slice(inputStart, inputStart + 500);
    if (!pathChunk.includes("index.css")) continue;

    // Find end of this tool_use by scanning braces from input
    let depth = 0;
    let end = inputStart;
    let started = false;
    for (let i = inputStart; i < line.length; i++) {
      const c = line[i];
      if (c === "{") {
        depth++;
        started = true;
      } else if (c === "}") {
        depth--;
        if (started && depth === 0) {
          end = i + 1;
          break;
        }
      } else if (c === '"') {
        // skip strings
        i++;
        while (i < line.length) {
          if (line[i] === "\\") {
            i += 2;
            continue;
          }
          if (line[i] === '"') break;
          i++;
        }
      }
    }
    const inputObj = line.slice(inputStart + '"input":'.length, end);
    const path = extractStringField(inputObj, "path") || "";
    if (!path.replace(/\\/g, "/").endsWith("apps/web/src/index.css")) continue;

    if (kind === "Write") {
      const contents = extractStringField(inputObj, "contents");
      if (contents != null) {
        ops.push({ li, kind, len: contents.length });
        content = contents;
      }
    } else {
      const old_string = extractStringField(inputObj, "old_string");
      const new_string = extractStringField(inputObj, "new_string");
      if (old_string == null || new_string == null) continue;
      ops.push({
        li,
        kind,
        oldLen: old_string.length,
        newLen: new_string.length,
        found: content ? content.includes(old_string) : false,
      });
      if (content != null) {
        if (content.includes(old_string)) {
          content = content.replace(old_string, new_string);
        }
      }
    }
  }
}

console.log("ops", ops.length);
console.log(
  ops.slice(-20).map((o) =>
    o.kind === "Write" ? `W@${o.li}:${o.len}` : `S@${o.li}:${o.found}:${o.oldLen}->${o.newLen}`,
  ),
);
console.log("final len", content?.length);
if (content) {
  // Stop before the accidental overwrite that only contains sales-page fragment
  // The bad write is the last Write with small content (~1937) that starts with `.sales-page`
  // Re-run but skip that last destructive write
}
fs.writeFileSync("d:/MMM/AI Affiliate/scripts/css-ops.json", JSON.stringify(ops.slice(-40), null, 2));
if (content) {
  fs.writeFileSync("d:/MMM/AI Affiliate/scripts/css-final-attempt.css", content);
  console.log(content.slice(0, 200));
  console.log("---tail---");
  console.log(content.slice(-300));
}
