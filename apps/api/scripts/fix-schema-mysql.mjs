import fs from "node:fs";

const path = "prisma/schema.prisma";
const raw = fs.readFileSync(path);
let s;
try {
  s = new TextDecoder("utf-8", { fatal: true }).decode(raw);
  console.log("source already valid utf-8");
} catch {
  s = new TextDecoder("windows-1252").decode(raw);
  console.log("source decoded as windows-1252");
}

s = s
  .replaceAll("\u2014", "-")
  .replaceAll("\u2013", "-")
  .replaceAll("\uFFFD", "-")
  .replace(/ @db\.Uuid/g, "")
  .replace(
    /datasource db \{[\s\S]*?\n\}/,
    'datasource db {\n  provider = "mysql"\n  url      = env("DATABASE_URL")\n}',
  )
  .replace(
    /capabilities\s+AICapability\[\]/,
    'capabilities Json     @default("[]")',
  );

fs.writeFileSync(path, s, "utf8");
new TextDecoder("utf-8", { fatal: true }).decode(fs.readFileSync(path));

console.log("rewrote valid utf8");
console.log("mysql", /provider = "mysql"/.test(s));
console.log("uuidLeft", (s.match(/@db\.Uuid/g) || []).length);
console.log("capabilitiesJson", /capabilities Json/.test(s));
