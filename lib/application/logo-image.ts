import sharp from "sharp";

export async function normalizeLogo(file: File): Promise<Buffer> {
  if (!file.size || file.size > 2 * 1024 * 1024)
    throw new Error("Choose an image smaller than 2 MB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const png = bytes
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const webp =
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP";
  if (!png && !jpeg && !webp)
    throw new Error("Choose a PNG, JPEG or WebP image.");
  const image = sharp(bytes, {
    limitInputPixels: 16_000_000,
    animated: false,
  });
  const metadata = await image.metadata();
  if (!metadata.format || !["png", "jpeg", "webp"].includes(metadata.format))
    throw new Error("Choose a PNG, JPEG or WebP image.");
  return image
    .rotate()
    .resize(512, 512, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80, effort: 6, smartSubsample: true })
    .toBuffer();
}

export async function normalizeBanner(file: File): Promise<Buffer> {
  if (!file.size || file.size > 4 * 1024 * 1024)
    throw new Error("Choose an image smaller than 4 MB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const png = bytes
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const webp =
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP";
  if (!png && !jpeg && !webp)
    throw new Error("Choose a PNG, JPEG or WebP image.");
  const image = sharp(bytes, {
    limitInputPixels: 24_000_000,
    animated: false,
  });
  const metadata = await image.metadata();
  if (!metadata.format || !["png", "jpeg", "webp"].includes(metadata.format))
    throw new Error("Choose a PNG, JPEG or WebP image.");
  const resized = image
    .rotate()
    .resize(1440, 960, {
      fit: "inside",
      withoutEnlargement: true,
    });
  let output = await resized
    .clone()
    .webp({ quality: 78, effort: 6, smartSubsample: true })
    .toBuffer();
  if (output.byteLength > 350 * 1024) {
    output = await resized
      .clone()
      .webp({ quality: 66, effort: 6, smartSubsample: true })
      .toBuffer();
  }
  if (output.byteLength > 500 * 1024) {
    output = await resized
      .clone()
      .webp({ quality: 54, effort: 6, smartSubsample: true })
      .toBuffer();
  }
  if (output.byteLength > 800 * 1024)
    throw new Error("Choose a smaller image (compressed banner exceeds 800 KB).");
  return output;
}

export async function normalizeAvatar(file: File): Promise<Buffer> {
  if (!file.size || file.size > 4 * 1024 * 1024)
    throw new Error("Choose an image smaller than 4 MB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const png = bytes
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const webp =
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP";
  if (!png && !jpeg && !webp)
    throw new Error("Choose a PNG, JPEG or WebP image.");
  const image = sharp(bytes, {
    limitInputPixels: 16_000_000,
    animated: false,
  });
  const metadata = await image.metadata();
  if (!metadata.format || !["png", "jpeg", "webp"].includes(metadata.format))
    throw new Error("Choose a PNG, JPEG or WebP image.");
  const output = await image
    .rotate()
    .resize(256, 256, { fit: "cover", position: "attention" })
    .webp({ quality: 80, effort: 6, smartSubsample: true })
    .toBuffer();
  if (output.byteLength > 150 * 1024) {
    return image
      .rotate()
      .resize(256, 256, { fit: "cover", position: "attention" })
      .webp({ quality: 65, effort: 6, smartSubsample: true })
      .toBuffer();
  }
  return output;
}
