import PremiumCollection from "@/components/PremiumCollection";
import HomeBelowFoldLazy from "@/components/HomeBelowFoldLazy";

type ProductTeaser = {
  title: string;
  imageUrl: string;
  price: number;
  color: string;
  link: string;
};

/**
 * Premium stays eager (near first viewport). Everything below is deferred
 * until scroll via HomeBelowFoldLazy so images are not fetched on initial load.
 */
export default function HomeBelowFold({
  productData,
}: {
  productData: ProductTeaser[];
}) {
  return (
    <>
      <PremiumCollection />
      <HomeBelowFoldLazy productData={productData} />
    </>
  );
}
