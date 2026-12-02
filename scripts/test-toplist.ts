// node --experimental-strip-types scripts/test-toplist.ts ocr1.txt ocr2.txt ...
import { readFileSync } from "node:fs";
import { parseTopSongs, mergeSongs, topArtistsFromSongs } from "../lib/parseTopList";

const lists = process.argv.slice(2).map((f) => parseTopSongs(readFileSync(f, "utf8")));
const songs = mergeSongs(lists);
console.log("SONGS");
for (const s of songs) console.log(`  ${s.listens.toString().padStart(3)}  ${s.title ?? "(no title)"}  --  ${s.artist}${s.truncated ? " [cut off]" : ""}`);
console.log("TOP ARTISTS");
for (const a of topArtistsFromSongs(songs)) console.log(`  ${a.listens.toString().padStart(3)}  ${a.name}${a.truncated ? " [cut off]" : ""}`);
