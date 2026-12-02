"use client";

import dynamic from "next/dynamic";
import LazyHomeSection from "@/components/LazyHomeSection";

const FlashSale = dynamic(() => import("@/components/FlashSale"), {
  ssr: false,
});
const TopSelling = dynamic(() => import("@/components/TopSelling"), {
  ssr: false,
});
const LeatherWallet = dynamic(() => import("@/components/LeatherWallet"), {
  ssr: false,
});
const Collections = dynamic(() => import("@/components/Collections"), {
  ssr: false,
});
const CraftStory = dynamic(() => import("@/components/CraftStory"), {
  ssr: false,
});
const HomeReviews = dynamic(() => import("@/components/HomeReviews"), {
  ssr: false,
});
const HomeFAQ = dynamic(() => import("@/components/HomeFAQ"), {
  ssr: false,
});

type ProductTeaser = {
  title: string;
  imageUrl: string;
  price: number;
  color: string;
  link: string;
};

/** Below-fold home blocks: mount only when scrolled near (images/JS deferred). */
export default function HomeBelowFoldLazy({
  productData,
}: {
  productData: ProductTeaser[];
}) {
  return (
    <>
      <LazyHomeSection minHeight={620}>
        <FlashSale />
      </LazyHomeSection>
      <LazyHomeSection minHeight={640}>
        <TopSelling />
      </LazyHomeSection>
      <LazyHomeSection minHeight={560}>
        <LeatherWallet productData={productData} />
      </LazyHomeSection>
      <LazyHomeSection minHeight={520}>
        <Collections />
      </LazyHomeSection>
      <LazyHomeSection minHeight={480}>
        <CraftStory />
      </LazyHomeSection>
      <LazyHomeSection minHeight={560}>
        <HomeReviews />
      </LazyHomeSection>
      <LazyHomeSection minHeight={520}>
        <HomeFAQ />
      </LazyHomeSection>
    </>
  );
}
