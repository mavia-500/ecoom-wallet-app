import type { Metadata } from "next";
import trifoldProducts from "@/data/trifoldProducts";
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
  return trifoldProducts.map((item) => ({
    product: productSlug(item.title),
  }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { product } = await params;
  const found = findProductByParam(trifoldProducts, product);
  const item = found ? applySiteSalePricing(found) : found;
  return productMetadata(item, "trifoldwallet", "Tri-Fold Wallet");
}

export default async function TrifoldProductPage({ params }: Props) {
  const { product } = await params;
  const found = findProductByParam(trifoldProducts, product);
  const item = found ? applySiteSalePricing(found) : null;

  return (
    <>
      {item && (
        <JsonLd
          data={[
            productJsonLd(item, "trifoldwallet", "Tri-Fold Wallet"),
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Tri-Fold Wallets", path: "/trifoldwallet" },
              { name: item.title, path: productHref("trifoldwallet", item) },
            ]),
          ]}
        />
      )}
      <LcpPreload href={item?.image[0]} />
      <WholeProductDetail products={item} />
    </>
  );
}
