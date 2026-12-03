import { Suspense } from "react";
import ProductsCatalog from "@/components/ProductsCatalog";
import JsonLd from "@/components/JsonLd";
import LcpPreload from "@/components/LcpPreload";
import { getCatalogProducts } from "@/lib/catalog";
import { breadcrumbJsonLd, catalogItemListJsonLd } from "@/lib/seo";

export default function ProductsPage() {
  const products = getCatalogProducts();
  const title = "All products";
  const description =
    "Every Hilyah leather wallet in one place cash on delivery across Pakistan.";

  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: title, path: "/products" },
          ]),
          catalogItemListJsonLd({
            name: title,
            description,
            path: "/products",
            products,
          }),
        ]}
      />
      <LcpPreload
        href={products[0]?.image[0]}
        hrefs={[products[1]?.image[0]]}
      />
      <Suspense
        fallback={
          <div className="px-4 py-16 text-center text-sm text-[var(--ink-soft)]">
            Loading products…
          </div>
        }
      >
        <ProductsCatalog products={products} />
      </Suspense>
    </>
  );
}
