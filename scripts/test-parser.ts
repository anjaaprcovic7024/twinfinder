// Runs the Wrapped parser on OCR text files: node --experimental-strip-types scripts/test-parser.ts a.txt b.txt
import { readFileSync } from "node:fs";
import { parseWrapped, mergeParsed, type ParsedTwin } from "../lib/parseWrapped";

let merged: ParsedTwin = {};
for (const f of process.argv.slice(2)) {
  const p = parseWrapped(readFileSync(f, "utf8"));
  console.log(f, p);
  merged = mergeParsed(merged, p);
}
console.log("MERGED", merged);
