// Deterministic rasterization/ICO packaging from the reviewed vector symbol.
const sharp = require("sharp");
const { readFileSync, writeFileSync } = require("node:fs");
(async () => {
  const source = readFileSync("public/brand/icon.svg");
  writeFileSync("app/icon.svg", source);
  const sizes = [16, 32, 48, 64, 128, 256];
  const frames = await Promise.all(
    sizes.map((size) => sharp(source).resize(size, size).png().toBuffer()),
  );
  const header = Buffer.alloc(6 + 16 * sizes.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  frames.forEach((frame, index) => {
    const entry = 6 + index * 16;
    header[entry] = sizes[index] % 256;
    header[entry + 1] = sizes[index] % 256;
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(frame.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += frame.length;
  });
  writeFileSync("app/favicon.ico", Buffer.concat([header, ...frames]));
  await sharp(source).resize(180, 180).png().toFile("app/apple-icon.png");
  console.log(
    "Generated SVG, multi-resolution ICO and Apple icon from supplied vector.",
  );
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
