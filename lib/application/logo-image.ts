import sharp from "sharp";

export async function normalizeLogo(file: File): Promise<Buffer> {
  if (!file.size || file.size > 2 * 1024 * 1024)
    throw new Error("Choose an image smaller than 2 MB.");
  const image = sharp(Buffer.from(await file.arrayBuffer()), {
    limitInputPixels: 16_000_000,
    animated: false,
  });
  const metadata = await image.metadata();
  if (!metadata.format || !["png", "jpeg", "webp"].includes(metadata.format))
    throw new Error("Choose a PNG, JPEG or WebP image.");
  return image.rotate().resize(512, 512, { fit: "inside", withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
}
