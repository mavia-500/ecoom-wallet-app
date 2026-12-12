"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconCheck,
  IconChevronDown,
  IconEye,
  IconFire,
  IconShoppingCart,
} from "@/components/icons";
import ImageSlider from "./ImageSlider";
import Breadcrumbs from "./Breadcrumbs";
import ProductSaleCountdown from "./ProductSaleCountdown";
import { useCart } from "@/context/CartContext";
import { extraReviewMeta, loadExtraReviews } from "@/data/extraReviews";
import { productImageAlts } from "@/lib/imageAlt";
import { trackMetaEvent } from "@/lib/metaPixel";
import { trackTikTokEvent } from "@/lib/tiktokPixel";

interface Review {
  id: number;
  username: string;
  comment: string;
  rating?: number;
  date?: string;
}

interface Product {
  id: number;
  title: string;
  description: string;
  image: string[];
  imageAlts?: string[];
  video?: string | string[];
  color: string;
  price: number;
  discountedPrice: number;
  stock: number;
  reviews: Review[];
}

interface WholeProductDetailProps {
  products: Product | null;
}

const categoryLabels: Record<string, string> = {
  bifoldwallet: "Bi-Fold",
  trifoldwallet: "Tri-Fold",
  cardholder: "Card Holder",
  longwallet: "Traveller Wallet",
  gifts: "Gifts",
};

const WholeProductDetail: React.FC<WholeProductDetailProps> = ({
  products,
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [added, setAdded] = useState(false);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [extraReviews, setExtraReviews] = useState<Review[]>([]);
  const [viewingCount, setViewingCount] = useState<number | null>(null);
  const [soldProof, setSoldProof] = useState<{
    sold: number;
    hours: number;
  } | null>(null);
  const reviewsPerPage = 6;
  const pathname = usePathname();
  const category = pathname?.split("/")[1] || "bifoldwallet";
  const categoryLabel = categoryLabels[category] || "Wallets";
  const { addItem, openCart } = useCart();

  useEffect(() => {
    window.scrollTo(0, 0);
    setDescExpanded(false);
    setExtraReviews([]);
    setCurrentPage(1);
    // Fresh social-proof numbers each product visit (client-only).
    setViewingCount(Math.floor(Math.random() * 461) + 40); // 40–500
    setSoldProof({
      sold: Math.floor(Math.random() * 36) + 5, // 5–40
      hours: Math.floor(Math.random() * 19) + 6, // 6–24
    });
  }, [pathname, products?.id]);

  useEffect(() => {
    if (!reviewsOpen || !products) return;
    const extra = extraReviewMeta(category, products.id);
    if (extra.count === 0 || extraReviews.length >= extra.count) return;
    let cancelled = false;
    loadExtraReviews(category, products.id).then((list) => {
      if (!cancelled) setExtraReviews(list);
    });
    return () => {
      cancelled = true;
    };
  }, [reviewsOpen, products, category, extraReviews.length]);

  useEffect(() => {
    if (!products) return;
    const finalPrice = products.price - products.discountedPrice;
    const contentId = `${category}_${products.id}`;
    // One ViewContent per product per tab session (blocks Strict Mode doubles).
    const viewParams = {
      content_ids: [contentId],
      content_type: "product",
      content_name: products.title,
      value: finalPrice,
      currency: "PKR",
    };
    trackMetaEvent("ViewContent", viewParams, { eventID: `vc:${contentId}` });
    trackTikTokEvent(
      "ViewContent",
      {
        contents: [
          {
            content_id: contentId,
            content_type: "product",
            content_name: products.title,
            content_category: category,
            price: finalPrice,
          },
        ],
        value: finalPrice,
        currency: "PKR",
      },
      { eventID: `vc:${contentId}` },
    );
  }, [products, category]);

  if (!products) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center px-4 py-16">
        <div className="text-center">
          <h1 className="font-display text-2xl font-semibold text-[var(--ink)]">
            Product not found
          </h1>
          <p className="mt-2 text-[var(--ink-soft)]">
            This item is currently unavailable.
          </p>
          <Link
            href="/"
            className="btn-primary mt-6 inline-block rounded-md px-5 py-2.5 text-sm"
          >
            Back to home
          </Link>
        </div>
      </div>
    );
  }

  const orderHref = `/placeorder?id=${products.id}&title=${encodeURIComponent(products.title)}&image=${encodeURIComponent(products.image[0])}&color=${encodeURIComponent(products.color)}&price=${products.price}&discountedPrice=${products.discountedPrice}&category=${encodeURIComponent(category)}`;
  const finalPrice = products.price - products.discountedPrice;
  const hasDiscount = products.discountedPrice > 0;
  const inStock = (products.stock ?? 0) > 0;
  const percent = hasDiscount
    ? Math.round((products.discountedPrice / products.price) * 100)
    : 0;

  const handleAddToCart = () => {
    addItem({
      id: products.id,
      title: products.title,
      image: products.image[0],
      color: products.color,
      price: products.price,
      discountedPrice: products.discountedPrice,
      category,
    });
    setAdded(true);
    // Meta AddToCart is fired once inside CartContext.addItem (no duplicate here).
    window.setTimeout(() => setAdded(false), 1800);
  };

  const extraMeta = extraReviewMeta(category, products.id);
  const displayReviews =
    extraReviews.length > 0
      ? [...products.reviews, ...extraReviews].sort((a, b) =>
          (b.date || "").localeCompare(a.date || ""),
        )
      : products.reviews;
  const reviewCount = products.reviews.length + extraMeta.count;
  const indexOfLastReview = currentPage * reviewsPerPage;
  const indexOfFirstReview = indexOfLastReview - reviewsPerPage;
  const currentReviews = displayReviews.slice(
    indexOfFirstReview,
    indexOfLastReview,
  );
  const totalPages = Math.max(
    1,
    Math.ceil(displayReviews.length / reviewsPerPage),
  );
  const ratingSum =
    products.reviews.reduce((sum, r) => sum + (r.rating ?? 0), 0) +
    extraMeta.ratingSum;
  const avgRating =
    reviewCount > 0 ? (ratingSum / reviewCount).toFixed(1) : null;

  return (
    <div className="px-3 pb-28 pt-3 sm:px-6 sm:pb-10 sm:pt-4 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: "All Products", href: "/products" },
            { label: categoryLabel, href: `/${category}` },
            { label: products.title },
          ]}
        />

        <div
          className="overflow-hidden bg-[var(--surface)]"
          style={{ border: "1px solid var(--line)" }}
        >
          {hasDiscount && <ProductSaleCountdown productId={products.id} />}
          <ImageSlider
            images={products.image}
            imageAlts={productImageAlts(
              products.title,
              products.color,
              products.image.length,
              products.imageAlts,
            )}
            productTitle={products.title}
            video={products.video}
            badge={
              hasDiscount ? (
                <span
                  className="pointer-events-none absolute left-3 top-3 z-10 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#faf9f7] sm:left-4 sm:top-4 sm:text-xs"
                  style={{ background: "var(--olive)" }}
                >
                  Sale {percent}% off
                </span>
              ) : undefined
            }
          />

          {(viewingCount !== null || soldProof) && (
            <div className="flex flex-col gap-1.5 px-3 pb-3 pt-0.5 text-sm text-[var(--ink)] sm:px-4">
              {viewingCount !== null && (
                <p className="flex items-center gap-2" aria-live="polite">
                  <IconEye
                    className="h-4 w-4 shrink-0 text-[var(--ink-soft)]"
                    aria-hidden
                  />
                  <span>
                    <span className="font-semibold">{viewingCount}</span>{" "}
                    <span className="font-semibold">People</span> are viewing
                    this right now
                  </span>
                </p>
              )}
              {soldProof && (
                <p className="flex items-center gap-2" aria-live="polite">
                  <IconFire
                    className="h-3.5 w-3.5 shrink-0 text-[var(--cognac)]"
                    aria-hidden
                  />
                  <span>
                    <span className="font-semibold">{soldProof.sold}</span> sold
                    in last{" "}
                    <span className="font-semibold">{soldProof.hours}</span>{" "}
                    hours
                  </span>
                </p>
              )}
              <p
                className="font-semibold text-[var(--ink)]"
                dir="rtl"
                lang="ur"
              >
                آپ قیمت ادا کرنے سے پہلے اپنا پارسل کھول کر چیک کر سکتے ہیں
              </p>
            </div>
          )}

          <div className="p-4 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3">
              <h1 className="font-display text-xl font-semibold text-[var(--ink)] sm:text-3xl">
                {products.title}
              </h1>
              {hasDiscount && (
                <span
                  className="rounded px-2 py-1 text-xs font-semibold uppercase tracking-wide text-[#faf9f7]"
                  style={{ background: "var(--cognac)" }}
                >
                  Sale {percent}% off
                </span>
              )}
            </div>

            <div className="mt-3">
              <p
                className={`whitespace-pre-line text-sm leading-relaxed text-[var(--ink-soft)] sm:text-base ${
                  descExpanded ? "" : "line-clamp-2"
                }`}
              >
                {products.description}
              </p>
              {products.description.length > 90 && (
                <button
                  type="button"
                  onClick={() => setDescExpanded((open) => !open)}
                  className="mt-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-sm font-bold text-[var(--leather)] underline underline-offset-2 transition hover:bg-[var(--bg-deep)] hover:text-[var(--cognac)]"
                  aria-expanded={descExpanded}
                >
                  {descExpanded ? "See less" : "See more"}
                  <IconChevronDown
                    className={`h-4 w-4 transition-transform ${
                      descExpanded ? "rotate-180" : ""
                    }`}
                    aria-hidden
                  />
                </button>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm sm:text-base">
              <p className="inline-flex items-center gap-1.5 rounded-md bg-[var(--bg-deep)] px-3 py-1.5">
                <span className="font-semibold text-[var(--cognac)]">Color:</span>
                <span className="font-semibold text-[var(--ink)]">
                  {products.color}
                </span>
              </p>
              <p
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 ${
                  inStock
                    ? "bg-[var(--olive)]/15"
                    : "bg-[var(--sale)]/10"
                }`}
              >
                <span className="font-semibold text-[var(--cognac)]">Stock:</span>
                {inStock ? (
                  <span className="font-bold text-[var(--olive)]">
                    In stock ({products.stock} left)
                  </span>
                ) : (
                  <span className="font-bold text-[#9b2c2c]">
                    Out of stock
                  </span>
                )}
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-baseline gap-3">
              <span className="text-2xl font-bold text-[var(--sale)]">
                Rs {finalPrice.toLocaleString()}
              </span>
              {hasDiscount && (
                <span className="text-base text-[var(--ink-soft)] line-through">
                  Rs {products.price.toLocaleString()}
                </span>
              )}
            </div>

            <ul className="mt-5 grid gap-2 text-sm text-[var(--ink-soft)] sm:grid-cols-2">
              <li>✓ Genuine leather craftsmanship</li>
              <li>✓ Cash on delivery available</li>
              <li>✓ Fast nationwide delivery</li>
              <li>✓ Lifetime leather warranty</li>
            </ul>

            <div
              className="mt-6 rounded-md bg-[var(--bg)] p-4"
              style={{ border: "1px solid var(--line)" }}
            >
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                How ordering works
              </h2>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-[var(--ink-soft)]">
                <li>Add to cart (or order now)</li>
                <li>Enter your delivery details</li>
                <li>Pay cash when the parcel arrives</li>
              </ol>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!inStock}
                className="btn-secondary w-full flex-1 rounded-md py-3.5 text-center text-base disabled:cursor-not-allowed disabled:opacity-50"
              >
                {!inStock
                  ? "Out of stock"
                  : added
                    ? "Added to cart ✓"
                    : "Add to cart"}
              </button>
              {inStock ? (
                <Link href={orderHref} className="w-full flex-1">
                  <span className="btn-primary block w-full rounded-md py-3.5 text-center text-base">
                    Order now (COD)
                  </span>
                </Link>
              ) : (
                <span className="btn-primary block w-full flex-1 cursor-not-allowed rounded-md py-3.5 text-center text-base opacity-50">
                  Order now (COD)
                </span>
              )}
            </div>

            {added && (
              <p className="mt-3 text-center text-sm text-[var(--olive)]">
                Added!{" "}
                <button
                  type="button"
                  onClick={openCart}
                  className="underline underline-offset-2"
                >
                  View cart
                </button>
              </p>
            )}

            <p className="mt-3 text-center text-xs text-[var(--ink-soft)]">
              Need help choosing?{" "}
              <a
                href={`https://wa.me/923285478737?text=${encodeURIComponent(`Hi, I have a question about ${products.title}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--cognac)] hover:underline"
              >
                WhatsApp us
              </a>
            </p>

            <div
              className="mt-10 border-t pt-8"
              style={{ borderColor: "var(--line)" }}
            >
              <button
                type="button"
                onClick={() => setReviewsOpen((open) => !open)}
                className="flex w-full items-center justify-between gap-3 rounded-md bg-[var(--bg)] px-4 py-3.5 text-left transition-colors hover:bg-[var(--bg-deep)]"
                style={{ border: "1px solid var(--line)" }}
                aria-expanded={reviewsOpen}
                aria-controls="product-reviews"
              >
                <span>
                  <h2 className="font-display text-lg font-semibold text-[var(--ink)] sm:text-xl">
                    Customer reviews
                  </h2>
                  <span className="mt-0.5 block text-xs text-[var(--ink-soft)]">
                    {reviewCount}{" "}
                    {reviewCount === 1 ? "review" : "reviews"}
                    {avgRating ? ` · ${avgRating} ★` : ""}
                  </span>
                </span>
                <IconChevronDown
                  className={`h-5 w-5 flex-shrink-0 text-[var(--ink-soft)] transition-transform duration-200 ${
                    reviewsOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden
                />
              </button>

              {reviewsOpen && (
                <div id="product-reviews" className="mt-4">
                  {extraMeta.count > 0 && extraReviews.length === 0 ? (
                    <p className="text-[var(--ink-soft)]">Loading reviews…</p>
                  ) : currentReviews.length === 0 ? (
                    <p className="text-[var(--ink-soft)]">No reviews yet.</p>
                  ) : (
                    <ul className="space-y-4">
                      {currentReviews.map((review) => (
                        <li
                          key={review.id}
                          className="bg-[var(--bg)] p-4"
                          style={{ border: "1px solid var(--line)" }}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <p className="font-medium text-[var(--ink)]">
                              {review.username}
                            </p>
                            {review.rating !== undefined && (
                              <div
                                className="flex"
                                aria-label={`${review.rating} out of 5 stars`}
                              >
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <span
                                    key={star}
                                    className={`text-sm ${
                                      review.rating && star <= review.rating
                                        ? "text-[var(--cognac)]"
                                        : "text-[var(--line)]"
                                    }`}
                                  >
                                    ★
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <p className="mt-2 text-sm text-[var(--ink-soft)]">
                            {review.comment}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}

                  {totalPages > 1 && (
                    <div className="mt-6 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setCurrentPage((p) => Math.max(1, p - 1))
                        }
                        disabled={currentPage === 1}
                        className={`rounded-md px-4 py-2.5 text-sm ${
                          currentPage === 1
                            ? "cursor-not-allowed bg-[var(--bg-deep)] text-[var(--ink-soft)]"
                            : "btn-primary"
                        }`}
                      >
                        Previous
                      </button>
                      <span className="text-xs text-[var(--ink-soft)]">
                        {currentPage} / {totalPages}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCurrentPage((p) => Math.min(totalPages, p + 1))
                        }
                        disabled={currentPage === totalPages}
                        className={`rounded-md px-4 py-2.5 text-sm ${
                          currentPage === totalPages
                            ? "cursor-not-allowed bg-[var(--bg-deep)] text-[var(--ink-soft)]"
                            : "btn-primary"
                        }`}
                      >
                        Next
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div
        className="fixed inset-x-0 bottom-[4.75rem] z-40 border-t bg-[var(--surface)] p-3 sm:hidden"
        style={{ borderColor: "var(--line)" }}
      >
        <div className="mx-auto flex max-w-4xl items-center gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-[var(--ink-soft)]">
              {products.title}
            </p>
            <p className="font-bold text-[var(--sale)]">
              Rs {finalPrice.toLocaleString()}
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddToCart}
            className="btn-secondary inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-md"
            aria-label={added ? "Added to cart" : "Add to cart"}
          >
            {added ? (
              <IconCheck className="h-5 w-5" aria-hidden />
            ) : (
              <IconShoppingCart className="h-5 w-5" aria-hidden />
            )}
          </button>
          <Link
            href={orderHref}
            className="btn-primary flex-shrink-0 rounded-md px-4 py-3 text-sm"
          >
            Order
          </Link>
        </div>
      </div>
    </div>
  );
};

export default WholeProductDetail;
