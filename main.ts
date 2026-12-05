// Entry program for the "Sum up 5 December's world news in one image" bounty.
// Node 22, standard library only — no dependencies, no network.
//
// The front page image is built ahead of time (entry.png beside this file);
// this program copies it into the output directory after checking it fits
// the competition gate: at most 1 MiB and at most 1024 by 1024 pixels.
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_BYTES = 1_048_576; // 1 MiB
const MAX_SIDE = 1024;

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "entry.png");
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const target = join(outDir, "entry.png");

// Read the pixel size straight from the PNG header (the IHDR chunk), so no
// image library is needed: 8-byte signature, then chunk length (4) and type
// "IHDR" (4), then width (4) at offset 16 and height (4) at offset 20.
function pngSize(buf: Buffer): { width: number; height: number } {
  const magic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length < 24 || !buf.subarray(0, 8).equals(magic)) {
    throw new Error("entry.png is not a PNG file");
  }
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function main(): void {
  if (!existsSync(source)) {
    throw new Error(`missing ${source}`);
  }
  const data = readFileSync(source);
  const { width, height } = pngSize(data);
  const problems: string[] = [];
  if (data.length > MAX_BYTES) {
    problems.push(`size ${data.length} bytes exceeds the ${MAX_BYTES}-byte cap`);
  }
  if (width > MAX_SIDE || height > MAX_SIDE) {
    problems.push(`dimensions ${width}x${height} exceed ${MAX_SIDE}x${MAX_SIDE}`);
  }
  if (problems.length > 0) {
    throw new Error(`entry.png fails the gate: ${problems.join("; ")}`);
  }
  mkdirSync(outDir, { recursive: true });
  copyFileSync(source, target);
  const hash = createHash("sha256").update(data).digest("hex");
  // Read the copy back and make sure the bytes that landed are the ones
  // we checked above, so a partial write can never pass silently.
  const written = readFileSync(target);
  if (createHash("sha256").update(written).digest("hex") !== hash) {
    throw new Error(`${target} does not match ${source} after copying`);
  }
  console.log(`wrote ${target} (${width}x${height}, ${data.length} bytes, sha256 ${hash})`);
}

main();
