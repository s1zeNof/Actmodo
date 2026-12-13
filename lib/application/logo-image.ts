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
    .webp({ quality: 85 })
    .toBuffer();
}

export async function normalizeBanner(file: File): Promise<Buffer> {
  if (!file.size || file.size > 3 * 1024 * 1024)
    throw new Error("Choose an image smaller than 3 MB.");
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
  const output = await image
    .rotate()
    .resize(1600, 500, {
      fit: "cover",
      position: "centre",
      withoutEnlargement: true,
    })
    .webp({ quality: 84 })
    .toBuffer();
  if (output.byteLength > 2 * 1024 * 1024)
    throw new Error("Choose a smaller image (normalized banner exceeds 2 MB).");
  return output;
}
