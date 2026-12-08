import type { Metadata } from "next";
import cardholderProducts from "@/data/carholderProducts";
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
  return cardholderProducts.map((item) => ({
    product: productSlug(item.title),
  }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { product } = await params;
  const found = findProductByParam(cardholderProducts, product);
  const item = found ? applySiteSalePricing(found) : found;
  return productMetadata(item, "cardholder", "Card Holder");
}

export default async function CardholderProductPage({ params }: Props) {
  const { product } = await params;
  const found = findProductByParam(cardholderProducts, product);
  const item = found ? applySiteSalePricing(found) : null;

  return (
    <>
      {item && (
        <JsonLd
          data={[
            productJsonLd(
              item,
              "cardholder",
              "Card Holder",
              extraReviewMeta("cardholder", item.id),
            ),
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Card Holders", path: "/cardholder" },
              { name: item.title, path: productHref("cardholder", item) },
            ]),
          ]}
        />
      )}
      <LcpPreload href={item?.image[0]} />
      <WholeProductDetail products={item} />
    </>
  );
}
