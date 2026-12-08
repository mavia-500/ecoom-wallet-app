import type { Metadata } from "next";
import bifoldProducts from "@/data/bifoldProduct";
import WholeProductDetail from "@/components/WholeProductDetail";
import JsonLd from "@/components/JsonLd";
import LcpPreload from "@/components/LcpPreload";
import {
  breadcrumbJsonLd,
  productJsonLd,
  productMetadata,
} from "@/lib/seo";
import {
  findProductByParam,
  productHref,
  productSlug,
} from "@/lib/productSlug";
import { extraReviewMeta } from "@/data/extraReviews";
import { applySiteSalePricing } from "@/lib/pricing";

type Props = { params: Promise<{ product: string }> };

export function generateStaticParams() {
  return bifoldProducts.map((item) => ({
    product: productSlug(item.title),
  }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { product } = await params;
  const found = findProductByParam(bifoldProducts, product);
  const item = found ? applySiteSalePricing(found) : found;
  return productMetadata(item, "bifoldwallet", "Bi-Fold Wallet");
}

export default async function BifoldProductPage({ params }: Props) {
  const { product } = await params;
  const found = findProductByParam(bifoldProducts, product);
  const item = found ? applySiteSalePricing(found) : null;

  return (
    <>
      {item && (
        <JsonLd
          data={[
            productJsonLd(
              item,
              "bifoldwallet",
              "Bi-Fold Wallet",
              extraReviewMeta("bifoldwallet", item.id),
            ),
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Bi-Fold Wallets", path: "/bifoldwallet" },
              { name: item.title, path: productHref("bifoldwallet", item) },
            ]),
          ]}
        />
      )}
      <LcpPreload href={item?.image[0]} />
      <WholeProductDetail products={item} />
    </>
  );
}
