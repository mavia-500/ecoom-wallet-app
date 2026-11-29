/**
 * Meta catalog requires JPEG/PNG. Create .jpg siblings for every catalog WebP
 * so feed URLs ending in .jpg resolve on the site.
 */
import fs from "fs";
import path from "path";
import sharp from "sharp";
import bifoldProducts from "../data/bifoldProduct";
import trifoldProducts from "../data/trifoldProducts";
import cardholderProducts from "../data/carholderProducts";
import longwalletProducts from "../data/longwalletProducts";
import giftProducts from "../data/giftProducts";

const products = [
  ...bifoldProducts,
  ...trifoldProducts,
  ...cardholderProducts,
  ...longwalletProducts,
  ...giftProducts,
];

const imagePaths = new Set<string>();
for (const p of products) {
  for (const img of p.image || []) {
    if (img.startsWith("/")) imagePaths.add(img);
  }
}
imagePaths.add("/images/logo1.webp");

async function ensureJpeg(webpPath: string): Promise<void> {
  if (!webpPath.toLowerCase().endsWith(".webp")) return;
  const absWebp = path.join(process.cwd(), "public", webpPath.replace(/^\//, ""));
  const absJpg = absWebp.replace(/\.webp$/i, ".jpg");
  if (!fs.existsSync(absWebp)) {
    console.warn("SKIP missing webp:", webpPath);
    return;
  }
  if (fs.existsSync(absJpg)) {
    const webpStat = fs.statSync(absWebp);
    const jpgStat = fs.statSync(absJpg);
    if (jpgStat.mtimeMs >= webpStat.mtimeMs) return;
  }
  await sharp(absWebp).jpeg({ quality: 85, mozjpeg: true }).toFile(absJpg);
  console.log("JPG", path.relative(process.cwd(), absJpg));
}

async function main() {
  let made = 0;
  for (const img of imagePaths) {
    const before = fs.existsSync(
      path.join(
        process.cwd(),
        "public",
        img.replace(/^\//, "").replace(/\.webp$/i, ".jpg"),
      ),
    );
    await ensureJpeg(img);
    const after = fs.existsSync(
      path.join(
        process.cwd(),
        "public",
        img.replace(/^\//, "").replace(/\.webp$/i, ".jpg"),
      ),
    );
    if (!before && after) made++;
  }
  console.log(`Done. Catalog images: ${imagePaths.size}. New JPGs this run: ${made}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
