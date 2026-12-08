"use client";

import React, { useEffect, useMemo, useRef, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { IconWhatsappSquare } from "@/components/icons";
import { useCart } from "@/context/CartContext";
import {
  buildMetaUserData,
  getMetaVisitorId,
  trackMetaEvent,
} from "@/lib/metaPixel";
import { trackTikTokEvent } from "@/lib/tiktokPixel";
import { DELIVERY_CHARGE, withDelivery } from "@/lib/pricing";

function readTtclid(): string {
  if (typeof window === "undefined") return "";
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("ttclid");
    if (fromUrl) {
      window.localStorage.setItem("hilyah_ttclid", fromUrl);
      return fromUrl;
    }
    return window.localStorage.getItem("hilyah_ttclid") || "";
  } catch {
    return "";
  }
}

interface FormData {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  province: string;
  city: string;
  notes: string;
}

function PlaceOrderContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { items, totalPrice, clearCart, isReady } = useCart();
  const fromCart = searchParams.get("from") === "cart";
  const submittingRef = useRef(false);
  /** Ensures one Purchase per successful order id (no double-fire). */
  const purchaseFiredRef = useRef<string | null>(null);
  const initiateCheckoutFiredRef = useRef(false);

  const [placeOrder, setOrderPlace] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderId, setOrderId] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [whatsappUrl, setWhatsappUrl] = useState("");

  const singleItem = useMemo(() => {
    if (fromCart) return null;
    const id = searchParams.get("id");
    const title = searchParams.get("title");
    if (!id || !title) return null;
    return {
      id: Number(id),
      title,
      image: searchParams.get("image") || "",
      color: searchParams.get("color") || "",
      price: Number(searchParams.get("price") || 0),
      discountedPrice: Number(searchParams.get("discountedPrice") || 0),
      category: searchParams.get("category") || "direct",
      quantity: 1,
    };
  }, [fromCart, searchParams]);

  const orderItems = fromCart ? items : singleItem ? [singleItem] : [];
  const subtotal = fromCart
    ? totalPrice
    : singleItem
      ? (singleItem.price - singleItem.discountedPrice) * singleItem.quantity
      : 0;
  const orderTotal = withDelivery(subtotal);

  const [formData, setFormData] = useState<FormData>({
    fullName: "",
    email: "",
    address: "",
    province: "",
    city: "",
    phone: "",
    notes: "",
  });

  // TikTok InitiateCheckout once cart/items are ready on this page.
  useEffect(() => {
    if (initiateCheckoutFiredRef.current || !isReady || orderItems.length === 0)
      return;
    initiateCheckoutFiredRef.current = true;
    const contentIds = orderItems.map((item) => `${item.category}_${item.id}`);
    trackTikTokEvent(
      "InitiateCheckout",
      {
        contents: orderItems.map((item) => {
          const unit = item.price - item.discountedPrice;
          return {
            content_id: `${item.category}_${item.id}`,
            content_type: "product",
            content_name: item.title,
            content_category: item.category,
            price: unit,
            num_items: item.quantity,
          };
        }),
        value: orderTotal,
        currency: "PKR",
      },
      { eventID: `ic:${contentIds.join("|")}` },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per checkout visit
  }, [isReady, orderTotal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || loading) return;
    if (orderItems.length === 0) {
      setError("Your cart is empty. Please add products first.");
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      const res = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formData,
          cartItems: orderItems,
          metaExternalId: getMetaVisitorId() || "",
          ttclid: readTtclid(),
        }),
      });
      const data = (await res.json()) as {
        orderId?: string;
        message?: string;
      };
      if (res.ok) {
        const id = data.orderId as string;
        const lines = orderItems
          .map((item) => {
            const unit = item.price - item.discountedPrice;
            return `- ${item.title} (${item.color}) x${item.quantity} = Rs ${unit * item.quantity}`;
          })
          .join("\n");

        const waText = encodeURIComponent(
          `New Hilyah Order\nOrder ID: ${id}\nName: ${formData.fullName}\nEmail: ${formData.email || "Not provided"}\nPhone: ${formData.phone}\nAddress: ${formData.address}\nProvince: ${formData.province || "Not provided"}\nCity: ${formData.city || "Not provided"}\nNotes: ${formData.notes || "None"}\n\nItems:\n${lines}\n\nSubtotal: Rs ${subtotal}\nDelivery: Rs ${DELIVERY_CHARGE}\nTotal: Rs ${orderTotal}`,
        );

        setWhatsappUrl(`https://wa.me/923285478737?text=${waText}`);
        // One Purchase only: same order id never fires twice (code or remount).
        if (purchaseFiredRef.current !== id) {
          purchaseFiredRef.current = id;
          const purchaseParams = {
            value: orderTotal,
            currency: "PKR",
            content_name: orderItems.map((item) => item.title).join(", "),
            content_ids: orderItems.map(
              (item) => `${item.category}_${item.id}`,
            ),
            content_type: "product",
            num_items: orderItems.reduce(
              (sum, item) => sum + item.quantity,
              0,
            ),
            order_id: id,
          };
          trackMetaEvent("Purchase", purchaseParams, {
            eventID: id,
            userData: buildMetaUserData({
              fullName: formData.fullName,
              email: formData.email,
              phone: formData.phone,
              city: formData.city,
              province: formData.province,
            }),
          });
          trackTikTokEvent(
            "Purchase",
            {
              contents: orderItems.map((item) => {
                const unit = item.price - item.discountedPrice;
                return {
                  content_id: `${item.category}_${item.id}`,
                  content_type: "product",
                  content_name: item.title,
                  content_category: item.category,
                  price: unit,
                  num_items: item.quantity,
                };
              }),
              value: orderTotal,
              currency: "PKR",
              order_id: id,
            },
            {
              eventID: id,
              email: formData.email,
              phone: formData.phone,
            },
          );
        }
        if (fromCart) clearCart();
        setOrderPlace(true);
        setError(null);
        setOrderId(id);
        setStatusMessage(data.message || "Order placed successfully!");
      } else {
        setError(data.message ?? null);
        submittingRef.current = false;
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "An error occurred";
      console.error(message);
      setError(message);
      submittingRef.current = false;
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const inputClass =
    "w-full rounded-md border px-4 py-2.5 text-sm focus:outline-none focus:ring-2";
  const inputStyle = {
    borderColor: "var(--line)",
    background: "var(--surface)",
  } as const;

  if (!isReady) {
    return (
      <div className="py-20 text-center text-[var(--ink-soft)]">Loading…</div>
    );
  }

  if (!placeOrder && !loading && orderItems.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-semibold text-[var(--ink)]">
          Nothing to checkout
        </h1>
        <p className="mt-3 text-sm text-[var(--ink-soft)]">
          Add products to your cart, or choose Order now on a product page.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/cart"
            className="btn-secondary rounded-md px-5 py-2.5 text-sm"
          >
            View cart
          </Link>
          <Link
            href="/bifoldwallet"
            className="btn-primary rounded-md px-5 py-2.5 text-sm"
          >
            Shop wallets
          </Link>
        </div>
      </div>
    );
  }

  const showConfirmation = placeOrder || loading;
  const actionsDisabled = loading;

  return (
    <div className="relative mx-auto max-w-lg px-4 py-12 sm:px-6">
      {loading && (
        <div
          className="fixed inset-0 z-[100] cursor-wait bg-[var(--ink)]/20"
          aria-hidden="true"
        />
      )}

      <div
        className="bg-[var(--surface)] p-6 sm:p-8"
        style={{ border: "1px solid var(--line)" }}
        aria-busy={loading}
      >
        {showConfirmation ? (
          <div className="text-center">
            {placeOrder ? (
              <>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--olive)]">
                  Order confirmed
                </p>
                <h2 className="font-display mt-2 text-2xl font-semibold text-[var(--ink)]">
                  Thank you for choosing Hilyah
                </h2>
                <p className="mt-4 rounded-md bg-[var(--bg)] px-4 py-3 text-sm text-[var(--ink)]">
                  Your order ID: <strong>{orderId}</strong>
                  <br />
                  <span className="text-[var(--ink-soft)]">
                    Save this ID for your records.
                  </span>
                </p>
                {statusMessage && (
                  <p className="mt-3 text-sm text-[var(--ink-soft)]">
                    {statusMessage}
                  </p>
                )}
                <p className="mt-4 text-sm text-[var(--ink-soft)]">
                  You will receive your order within 2-4 working days. Payment
                  is collected on delivery.
                </p>
              </>
            ) : (
              <div className="flex flex-col items-center py-4">
                <svg
                  className="mb-3 h-12 w-12 animate-spin text-[var(--cognac)]"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                  />
                </svg>
                <p className="font-medium text-[var(--ink)]">
                  Confirming your order…
                </p>
                <p className="mt-2 text-sm text-[var(--ink-soft)]">
                  Please wait — do not refresh or go back.
                </p>
              </div>
            )}

            <div
              className={`mt-6 ${actionsDisabled ? "opacity-50" : ""}`}
              aria-disabled={actionsDisabled}
            >
              {actionsDisabled || !whatsappUrl ? (
                <button
                  type="button"
                  disabled
                  className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-md bg-[#25D366] px-5 py-2.5 text-sm font-semibold text-white"
                >
                  <IconWhatsappSquare className="text-xl" />
                  Also notify shop on WhatsApp
                </button>
              ) : (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-[#25D366] px-5 py-2.5 text-sm font-semibold text-white"
                >
                  <IconWhatsappSquare className="text-xl" />
                  Also notify shop on WhatsApp
                </a>
              )}
              <div className="mt-4">
                {actionsDisabled ? (
                  <button
                    type="button"
                    disabled
                    className="btn-primary inline-block cursor-not-allowed rounded-md px-5 py-2.5 text-sm"
                  >
                    Continue shopping
                  </button>
                ) : (
                  <Link
                    href="/"
                    className="btn-primary inline-block rounded-md px-5 py-2.5 text-sm"
                  >
                    Continue shopping
                  </Link>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            <h1 className="font-display text-center text-2xl font-semibold text-[var(--ink)] sm:text-3xl">
              Place your order
            </h1>
            <p className="mt-2 text-center text-sm text-[var(--ink-soft)]">
              Cash on delivery · Ships from Islamabad
            </p>

            <div className="mt-6 space-y-3">
              {orderItems.map((item) => {
                const unit = item.price - item.discountedPrice;
                return (
                  <div
                    key={`${item.category}-${item.id}`}
                    className="flex gap-3 bg-[var(--bg)] p-3"
                    style={{ border: "1px solid var(--line)" }}
                  >
                    <img
                      src={item.image}
                      alt={`${item.title} ${item.color || ""} leather product`.replace(/\s+/g, " ").trim()}
                      className="h-16 w-16 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-[var(--ink)]">
                        {item.title}
                      </p>
                      <p className="text-xs text-[var(--ink-soft)]">
                        {item.color} · Qty {item.quantity}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-[var(--sale)]">
                        Rs {(unit * item.quantity).toLocaleString()}
                      </p>
                    </div>
                  </div>
                );
              })}
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-[var(--ink-soft)]">Subtotal</span>
                  <span className="font-medium text-[var(--ink)]">
                    Rs {subtotal.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ink-soft)]">Delivery</span>
                  <span className="font-medium text-[var(--ink)]">
                    Rs {DELIVERY_CHARGE.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-semibold text-[var(--ink)]">Total</span>
                  <span className="font-bold text-[var(--sale)]">
                    Rs {orderTotal.toLocaleString()}
                  </span>
                </div>
              </div>
              {fromCart && (
                <button
                  type="button"
                  onClick={() => router.push("/cart")}
                  className="text-xs font-medium text-[var(--cognac)] hover:underline"
                >
                  Edit cart
                </button>
              )}
            </div>

            <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-[var(--ink)]">
                  Full name <span className="text-[var(--cognac)]">*</span>
                </span>
                <input
                  type="text"
                  placeholder="e.g. Ahmed Khan"
                  className={inputClass}
                  style={inputStyle}
                  name="fullName"
                  autoComplete="name"
                  onChange={handleChange}
                  required
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-[var(--ink)]">
                  Email{" "}
                  <span className="text-[var(--ink-soft)]">(optional)</span>
                </span>
                <input
                  type="email"
                  placeholder="e.g. ahmed@email.com"
                  className={inputClass}
                  style={inputStyle}
                  name="email"
                  autoComplete="email"
                  onChange={handleChange}
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-[var(--ink)]">
                  Delivery address{" "}
                  <span className="text-[var(--cognac)]">*</span>
                </span>
                <input
                  type="text"
                  placeholder="House, street, area (مکمل پتہ)"
                  className={inputClass}
                  style={inputStyle}
                  required
                  name="address"
                  autoComplete="street-address"
                  onChange={handleChange}
                />
              </label>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-[var(--ink)]">
                    Province <span className="text-[var(--cognac)]">*</span>
                  </span>
                  <input
                    type="text"
                    placeholder="e.g. Punjab"
                    className={inputClass}
                    style={inputStyle}
                    name="province"
                    onChange={handleChange}
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-[var(--ink)]">
                    City <span className="text-[var(--cognac)]">*</span>
                  </span>
                  <input
                    type="text"
                    placeholder="e.g. Lahore"
                    className={inputClass}
                    style={inputStyle}
                    name="city"
                    autoComplete="address-level2"
                    onChange={handleChange}
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-[var(--ink)]">
                  Phone (WhatsApp preferred){" "}
                  <span className="text-[var(--cognac)]">*</span>
                </span>
                <input
                  type="tel"
                  placeholder="03XXXXXXXXX"
                  className={inputClass}
                  style={inputStyle}
                  required
                  name="phone"
                  autoComplete="tel"
                  inputMode="numeric"
                  pattern="[0-9+\-\s]{10,15}"
                  title="Enter a valid Pakistani phone number"
                  onChange={handleChange}
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-[var(--ink)]">
                  Notes (optional)
                </span>
                <textarea
                  placeholder="Landmark, preferred delivery time, etc."
                  className={inputClass}
                  style={inputStyle}
                  name="notes"
                  onChange={handleChange}
                  rows={3}
                />
              </label>

              <p className="rounded-md bg-[var(--bg)] px-3 py-2 text-xs text-[var(--ink-soft)]">
                You pay cash when the courier delivers. No online payment
                needed.
              </p>

              <button
                type="submit"
                disabled={
                  loading ||
                  !formData.fullName ||
                  !formData.address ||
                  !formData.phone
                }
                className={`w-full rounded-md py-3.5 text-sm font-semibold transition ${
                  loading ||
                  !formData.fullName ||
                  !formData.address ||
                  !formData.phone
                    ? "cursor-not-allowed bg-[var(--bg-deep)] text-[var(--ink-soft)]"
                    : "btn-primary"
                }`}
              >
                Confirm order (COD) Rs {orderTotal.toLocaleString()}
              </button>
            </form>
          </>
        )}

        {error && !loading && (
          <div
            className="mt-6 flex items-start gap-3 bg-[var(--bg)] p-4"
            style={{ border: "1px solid var(--line)" }}
          >
            <p className="flex-1 text-sm text-[var(--ink)]">{error}</p>
            <a
              href="https://wa.me/923285478737?text=Hello%2C%20I%20need%20help%20with%20my%20Hilyah%20order"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp support"
            >
              <IconWhatsappSquare className="text-4xl text-[#25D366]" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

export default function PlaceOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center text-[var(--ink-soft)]">Loading…</div>
      }
    >
      <PlaceOrderContent />
    </Suspense>
  );
}
