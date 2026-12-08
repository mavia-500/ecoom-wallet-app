import type { Metadata } from "next";
import giftProducts from "@/data/giftProducts";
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
import { applySiteSalePricing } from "@/lib/pricing";

type Props = { params: Promise<{ product: string }> };

export function generateStaticParams() {
  return giftProducts.map((item) => ({
    product: productSlug(item.title),
  }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { product } = await params;
  const found = findProductByParam(giftProducts, product);
  const item = found ? applySiteSalePricing(found) : found;
  return productMetadata(item, "gifts", "Gift");
}

export default async function GiftProductPage({ params }: Props) {
  const { product } = await params;
  const found = findProductByParam(giftProducts, product);
  const item = found ? applySiteSalePricing(found) : null;

  return (
    <>
      {item && (
        <JsonLd
          data={[
            productJsonLd(item, "gifts", "Gift"),
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Gifts", path: "/gifts" },
              { name: item.title, path: productHref("gifts", item) },
            ]),
          ]}
        />
      )}
      <LcpPreload href={item?.image[0]} />
      <WholeProductDetail products={item} />
    </>
  );
}
