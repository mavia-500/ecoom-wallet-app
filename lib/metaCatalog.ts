import bifoldProducts from "@/data/bifoldProduct";
import trifoldProducts from "@/data/trifoldProducts";
import cardholderProducts from "@/data/carholderProducts";
import longwalletProducts from "@/data/longwalletProducts";
import giftProducts from "@/data/giftProducts";
import { SITE_DEFAULT_URL, SITE_NAME } from "@/lib/site";
import { productHref } from "@/lib/productSlug";

/**
 * Meta Commerce requires `image_link` (single JPEG/PNG URL) and optional
 * `additional_image_link` (comma-separated). Keep `image_links` as the full
 * list for convenience / existing mappings.
 */
export type MetaFeedItem = {
  id: string;
  title: string;
  description: string;
  availability: "in stock" | "out of stock";
  condition: "new";
  price: string;
  link: string;
  image_link: string;
  additional_image_link: string;
  /** All product images as comma-separated public HTTPS URLs. */
  image_links: string;
  /** Meta catalog video column (direct .mp4 download URL). */
  "video[0].url": string;
  brand: string;
};

export type MetaCatalogItem = MetaFeedItem & {
  sale_price: string;
  product_type: string;
  google_product_category: string;
  color: string;
  item_group_id: string;
};

type SourceProduct = {
  id: number;
  title: string;
  description: string;
  image: string[];
  video?: string | string[];
  color: string;
  price: number;
  discountedPrice: number;
  stock: number;
};

function primaryVideoUrl(video?: string | string[]): string {
  if (!video) return "";
  const url = Array.isArray(video) ? video[0] : video;
  return url ? feedAbsoluteUrl(url) : "";
}

const GOOGLE_CATEGORY = "5605"; // Wallets

function cleanText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** Always production origin — never localhost from .env.local. */
function feedAbsoluteUrl(path: string): string {
  const base = SITE_DEFAULT_URL.replace(/\/$/, "");
  if (!path || path === "/") return `${base}/`;

  if (/^https?:\/\//i.test(path)) {
    try {
      const url = new URL(path);
      // Rewrite accidental localhost / wrong host to production.
      url.protocol = "https:";
      url.host = new URL(base).host;
      return url.href;
    } catch {
      return path;
    }
  }

  const pathname = path.startsWith("/") ? path : `/${path}`;
  const encodedPath = pathname
    .split("/")
    .map((segment) => (segment ? encodeURIComponent(segment) : ""))
    .join("/");

  return new URL(encodedPath, `${base}/`).href;
}

/**
 * Meta requires JPEG/PNG with Content-Type image/jpeg|png.
 * Site assets are WebP, so feed images go through /meta-img/... which
 * returns a real JPEG (static .jpg if present, otherwise converted).
 */
function feedImageUrl(assetPath: string): string {
  const base = SITE_DEFAULT_URL.replace(/\/$/, "");
  let pathname = assetPath.startsWith("/") ? assetPath : `/${assetPath}`;
  if (pathname.toLowerCase().endsWith(".webp")) {
    pathname = `${pathname.slice(0, -5)}.jpg`;
  } else if (!/\.(jpe?g|png)$/i.test(pathname)) {
    pathname = `${pathname}.jpg`;
  }
  const encodedPath = pathname
    .split("/")
    .map((segment) => (segment ? encodeURIComponent(segment) : ""))
    .join("/");
  return `${base}/meta-img${encodedPath}`;
}

function toAbsoluteImages(images: string[]): string[] {
  return images
    .filter(Boolean)
    .map((src) => feedImageUrl(src))
    .filter((url, index, arr) => arr.indexOf(url) === index);
}

function toItem(
  product: SourceProduct,
  categoryPath: string,
  productType: string,
): MetaCatalogItem {
  const finalPrice = product.price - product.discountedPrice;
  const hasSale = product.discountedPrice > 0;
  const images = toAbsoluteImages(
    product.image?.length ? product.image : ["/images/logo1.webp"],
  );
  const inStock = (product.stock ?? 0) > 0;
  const productPath = productHref(categoryPath, product).replace(
    /^https?:\/\/[^/]+/i,
    "",
  );

  return {
    id: `${categoryPath}_${product.id}`,
    title: cleanText(product.title).slice(0, 150),
    description: cleanText(product.description).slice(0, 5000),
    availability: inStock ? "in stock" : "out of stock",
    condition: "new",
    price: `${product.price.toFixed(2)} PKR`,
    sale_price: hasSale ? `${finalPrice.toFixed(2)} PKR` : "",
    link: feedAbsoluteUrl(productPath),
    image_link: images[0] ?? "",
    additional_image_link: images.slice(1).join(","),
    image_links: images.join(","),
    "video[0].url": primaryVideoUrl(product.video),
    brand: SITE_NAME,
    product_type: productType,
    google_product_category: GOOGLE_CATEGORY,
    color: product.color,
    item_group_id: categoryPath,
  };
}

export function getMetaCatalogItems(): MetaCatalogItem[] {
  return [
    ...bifoldProducts.map((p) =>
      toItem(p, "bifoldwallet", "Leather Wallets > Bi-Fold"),
    ),
    ...trifoldProducts.map((p) =>
      toItem(p, "trifoldwallet", "Leather Wallets > Tri-Fold"),
    ),
    ...cardholderProducts.map((p) =>
      toItem(p, "cardholder", "Leather Wallets > Card Holder"),
    ),
    ...longwalletProducts.map((p) =>
      toItem(p, "longwallet", "Leather Wallets > Traveller Wallet"),
    ),
    ...giftProducts.map((p) => toItem(p, "gifts", "Leather Wallets > Gifts")),
  ];
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Main Meta feed: standard image columns + video[0].url. */
const META_FEED_HEADERS = [
  "id",
  "title",
  "description",
  "availability",
  "condition",
  "price",
  "link",
  "image_link",
  "additional_image_link",
  "image_links",
  "video[0].url",
  "brand",
] as const satisfies readonly (keyof MetaFeedItem)[];

const META_CATALOG_HEADERS = [
  "id",
  "title",
  "description",
  "availability",
  "condition",
  "price",
  "sale_price",
  "link",
  "image_link",
  "additional_image_link",
  "image_links",
  "video[0].url",
  "brand",
  "product_type",
  "google_product_category",
  "color",
  "item_group_id",
] as const satisfies readonly (keyof MetaCatalogItem)[];

function buildCsvFromHeaders<T extends Record<string, string>>(
  items: T[],
  headers: readonly (keyof T & string)[],
): string {
  const rows = items.map((item) =>
    headers.map((key) => csvEscape(String(item[key] ?? ""))).join(","),
  );
  return [headers.join(","), ...rows].join("\r\n");
}

/** Main product CSV: UTF-8 BOM, Meta-standard image columns. */
export function buildMetaFeedCsv(): string {
  const items = getMetaCatalogItems();
  const body = buildCsvFromHeaders(items, META_FEED_HEADERS);
  return `\uFEFF${body}`;
}

/** Extended catalog CSV (Meta-friendly image_link + additional + full image_links). */
export function buildMetaCatalogCsv(): string {
  const items = getMetaCatalogItems();
  const body = buildCsvFromHeaders(items, META_CATALOG_HEADERS);
  return `\uFEFF${body}`;
}
