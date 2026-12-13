"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ChangeEvent, InputHTMLAttributes } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Banknote,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  FlaskConical,
  LockKeyhole,
  Mail,
  MapPin,
  Package,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { CART_SETTINGS, formatCartMoney, useCart } from "@/context/CartContext";

/* The form lives here; WooCommerce validates it, prices the order, creates it and
   sends the emails (POST /api/checkout/place → Store API checkout). */
const PAYMENT_LABELS: Record<string, { title: string; description: string }> = {
  cod: { title: "Cash on delivery", description: "Pay with cash when your order is delivered." },
};
import FreeShippingProgress from "@/components/cart/FreeShippingProgress";

const US_STATES =
  "AL:Alabama,AK:Alaska,AZ:Arizona,AR:Arkansas,CA:California,CO:Colorado,CT:Connecticut,DE:Delaware,FL:Florida,GA:Georgia,HI:Hawaii,ID:Idaho,IL:Illinois,IN:Indiana,IA:Iowa,KS:Kansas,KY:Kentucky,LA:Louisiana,ME:Maine,MD:Maryland,MA:Massachusetts,MI:Michigan,MN:Minnesota,MS:Mississippi,MO:Missouri,MT:Montana,NE:Nebraska,NV:Nevada,NH:New Hampshire,NJ:New Jersey,NM:New Mexico,NY:New York,NC:North Carolina,ND:North Dakota,OH:Ohio,OK:Oklahoma,OR:Oregon,PA:Pennsylvania,RI:Rhode Island,SC:South Carolina,SD:South Dakota,TN:Tennessee,TX:Texas,UT:Utah,VT:Vermont,VA:Virginia,WA:Washington,WV:West Virginia,WI:Wisconsin,WY:Wyoming,DC:District of Columbia"
    .split(",")
    .map((item) => item.split(":"));
const fieldClass =
  "h-12 w-full rounded-xl border border-[#E9E0EA] bg-white px-4 text-sm text-[#29232D] outline-none transition-colors placeholder:text-[#A79BA9] focus:border-primary focus:ring-2 focus:ring-primary/10";

function Field({
  label,
  name,
  value,
  onChange,
  error,
  className = "",
  ...props
}: {
  label: string;
  name: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  error?: string;
  className?: string;
} & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={className}>
      <label
        htmlFor={name}
        className="mb-2 block text-sm font-semibold text-[#514653]"
      >
        {label}
      </label>
      <input
        id={name}
        name={name}
        value={value}
        onChange={onChange}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${name}-error` : undefined}
        className={`${fieldClass} ${error ? "border-red-400" : ""}`}
        {...props}
      />
      {error && (
        <p id={`${name}-error`} className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function SectionHeading({
  icon: Icon,
  step,
  title,
  subtitle,
}: {
  icon: typeof FlaskConical;
  step: string | number;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-6 flex items-start gap-3">
      <div>
        <h2 className="font-heading mt-0.5 text-xl font-semibold tracking-[-0.04em] text-[#29232D] sm:text-2xl">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-1 text-sm leading-relaxed text-[#817586]">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}

export default function CheckoutClient() {
  const router = useRouter();
  const {
    items,
    hydrated,
    subtotal,
    shipping,
    total,
    shippingOptions,
    paymentMethods,
    selectShipping,
    refresh,
    busy,
  } = useCart();
  const [placing, setPlacing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const paymentMethod = paymentMethods.includes("cod") ? "cod" : null;
  const [form, setForm] = useState({
    email: "",
    firstName: "",
    lastName: "",
    company: "",
    address: "",
    apartment: "",
    city: "",
    state: "",
    zip: "",
    phone: "",
    country: "US",
  });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [consent, setConsent] = useState(false);
  // WooCommerce calculates shipping and the total; nothing is computed here.
  const shippingText =
    shipping == null ? "Calculated at checkout" : shipping === 0 ? "FREE" : formatCartMoney(shipping);
  const estimatedTotal = shipping == null ? subtotal : total;
  const update = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => ({ ...previous, [name]: undefined }));
    setSubmitError(null);
  };
  const validate = () => {
    const next: Record<string, string> = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      next.email = "Enter a valid email address.";
    for (const key of [
      "firstName",
      "lastName",
      "address",
      "city",
      "state",
    ] as const) {
      if (!form[key].trim()) next[key] = "This field is required.";
    }
    if (!/^\d{5}(-\d{4})?$/.test(form.zip.trim()))
      next.zip = "Enter a valid US ZIP code.";
    if (form.phone && !/^[\d\s()+.-]{7,20}$/.test(form.phone))
      next.phone = "Enter a valid phone number.";
    if (!consent)
      next.consent = "Please confirm the research-use acknowledgement.";
    setErrors(next);
    if (Object.keys(next).length) {
      document.getElementById(Object.keys(next)[0])?.focus();
      return false;
    }
    return true;
  };

  const placeOrder = async () => {
    if (placing || !validate()) return;
    if (!paymentMethod) {
      setSubmitError("No payment method is available right now. Please try again later.");
      return;
    }
    setPlacing(true);
    setSubmitError(null);
    try {
      const response = await fetch("/api/checkout/place", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ ...form, paymentMethod, consent }),
      });
      const result = (await response.json()) as { ok: boolean; error?: string };
      if (!result.ok) {
        setSubmitError(result.error ?? "The order could not be placed. Please try again.");
        setPlacing(false);
        return;
      }
      await refresh(); // WooCommerce emptied the cart
      router.push("/order-confirmation");
    } catch {
      setSubmitError("The store could not be reached. Your order was not placed; please try again.");
      setPlacing(false);
    }
  };

  return (
    <main className="min-h-screen px-4 pt-8 pb-6 sm:px-6 md:pt-10 lg:px-10">
      <div className="mx-auto max-w-7xl">
        {/* BREADCRUMB */}

        <nav
          aria-label="Breadcrumb"
          className="mb-7 flex items-center gap-2 text-xs text-[#96899A]"
        >
          <Link href="/" className="hover:text-primary transition-colors">
            Home
          </Link>

          <ChevronRight size={14} />

          <Link href="/cart" className="hover:text-primary transition-colors">
            Cart
          </Link>

          <ChevronRight size={14} />

          <span className="text-primary font-semibold">Checkout</span>
        </nav>

        <header className="mb-9 flex flex-col justify-between gap-5 border-b border-[#EEE6EF] pb-8 sm:flex-row sm:items-end">
          <div>
            <p className="text-secondary mb-3 text-[11px] font-semibold tracking-[0.14em] uppercase">
              T² Research Labs
            </p>
            <h1 className="section-heading">
              Checkout<span className="text-secondary">.</span>
            </h1>
            <p className="mt-2 text-sm text-[#817586]">
              Review your research selection and enter delivery details.
            </p>
          </div>
          <Link
            href="/cart"
            className="group border-primary/20 text-primary hover:border-primary hover:bg-primary inline-flex w-fit items-center gap-2 rounded-full border px-5 py-3 text-xs font-semibold transition-colors hover:text-white"
          >
            <ArrowLeft
              size={16}
              className="transition-transform group-hover:-translate-x-1"
            />{" "}
            Return to cart
          </Link>
        </header>
        {!hydrated ? (
          <div
            role="status"
            className="rounded-2xl border border-[#EEE6EF] p-10 text-center text-sm text-[#817586]"
          >
            Loading your cart...
          </div>
        ) : items.length === 0 ? (
          <section className="flex min-h-[350px] flex-col items-center justify-center rounded-2xl border border-[#EEE6EF] px-6 text-center">
            <span className="text-primary grid size-16 place-items-center rounded-2xl bg-[#F6E5F7]">
              <ShoppingBag size={29} />
            </span>
            <h2 className="font-heading mt-5 text-2xl font-bold text-[#29232D]">
              Your cart is empty
            </h2>
            <p className="mt-2 text-sm text-[#817586]">
              Add research products before proceeding to checkout.
            </p>
            <Link
              href="/shop"
              className="btn-primary mt-6"
            >
              Explore products <ArrowRight size={16} />
            </Link>
          </section>
        ) : (
          <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_390px] lg:gap-9">
            <div className="space-y-5">
              <section
                aria-labelledby="contact-title"
                className="rounded-[22px] border border-[#EEE6EF] p-5 sm:p-7"
              >
                <SectionHeading
                  icon={Mail}
                  step="01"
                  title="Contact information"
                  subtitle="We'll use this to contact you about your order."
                />
                <h3 id="contact-title" className="sr-only">
                  Contact information
                </h3>
                <Field
                  name="email"
                  label="Email address *"
                  type="email"
                  value={form.email}
                  onChange={update}
                  autoComplete="email"
                  placeholder="you@example.com"
                  error={errors.email}
                  required
                />
              </section>
              <section
                aria-label="Shipping address"
                className="rounded-[22px] border border-[#EEE6EF] p-5 sm:p-7"
              >
                <SectionHeading
                  icon={MapPin}
                  step="02"
                  title="Shipping address"
                  subtitle="Currently set up for US shipping addresses."
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    name="firstName"
                    label="First name *"
                    value={form.firstName}
                    onChange={update}
                    autoComplete="given-name"
                    error={errors.firstName}
                    required
                  />
                  <Field
                    name="lastName"
                    label="Last name *"
                    value={form.lastName}
                    onChange={update}
                    autoComplete="family-name"
                    error={errors.lastName}
                    required
                  />
                  <Field
                    name="company"
                    label="Company / laboratory (optional)"
                    value={form.company}
                    onChange={update}
                    autoComplete="organization"
                    className="sm:col-span-2"
                  />
                  <Field
                    name="address"
                    label="Street address *"
                    value={form.address}
                    onChange={update}
                    autoComplete="address-line1"
                    error={errors.address}
                    className="sm:col-span-2"
                    required
                  />
                  <Field
                    name="apartment"
                    label="Apartment, suite, etc. (optional)"
                    value={form.apartment}
                    onChange={update}
                    autoComplete="address-line2"
                    className="sm:col-span-2"
                  />
                  <Field
                    name="city"
                    label="City *"
                    value={form.city}
                    onChange={update}
                    autoComplete="address-level2"
                    error={errors.city}
                    required
                  />
                  <div>
                    <label
                      htmlFor="state"
                      className="mb-2 block text-xs font-semibold text-[#514653]"
                    >
                      State *
                    </label>
                    <div className="relative">
                      <select
                        id="state"
                        name="state"
                        value={form.state}
                        onChange={update}
                        autoComplete="address-level1"
                        aria-invalid={Boolean(errors.state)}
                        aria-describedby={
                          errors.state ? "state-error" : undefined
                        }
                        required
                        className={`${fieldClass} appearance-none pr-10 ${errors.state ? "border-red-400" : ""}`}
                      >
                        <option value="">Select state</option>
                        {US_STATES.map(([code, name]) => (
                          <option key={code} value={code}>
                            {name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        size={16}
                        className="pointer-events-none absolute top-4 right-4 text-[#817586]"
                      />
                    </div>
                    {errors.state && (
                      <p
                        id="state-error"
                        className="mt-1.5 text-xs text-red-600"
                      >
                        {errors.state}
                      </p>
                    )}
                  </div>
                  <Field
                    name="zip"
                    label="ZIP code *"
                    value={form.zip}
                    onChange={update}
                    autoComplete="postal-code"
                    inputMode="numeric"
                    error={errors.zip}
                    required
                  />
                  <Field
                    name="phone"
                    label="Phone (optional)"
                    type="tel"
                    value={form.phone}
                    onChange={update}
                    autoComplete="tel"
                    error={errors.phone}
                  />
                </div>
              </section>
              <section
                aria-label="Shipping method"
                className="rounded-[22px] border border-[#EEE6EF] p-5 sm:p-7"
              >
                <SectionHeading
                  icon={Truck}
                  step="03"
                  title="Delivery method"
                  subtitle="Rates come from our store and update with your cart."
                />
                <div className="space-y-3" role="radiogroup" aria-label="Shipping method">
                  {shippingOptions.length === 0 && (
                    <p className="text-sm text-[#817586]">Shipping options will appear once your cart is loaded.</p>
                  )}
                  {shippingOptions.map((option) => (
                    <label
                      key={option.rateId}
                      className={`flex cursor-pointer items-center gap-4 rounded-2xl border p-4 ${option.selected ? "border-primary/30 bg-[#FCF9FC]" : "border-[#EEE6EF] bg-white"}`}
                    >
                      <input
                        type="radio"
                        name="shipping-rate"
                        checked={option.selected}
                        disabled={busy || placing}
                        onChange={() => void selectShipping(option)}
                        className="size-4 accent-[#55205F]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#29232D]">{option.name}</p>
                        <p className="mt-1 text-xs text-[#817586]">US delivery</p>
                      </div>
                      <strong className="text-primary text-sm">
                        {option.price === 0 ? "FREE" : formatCartMoney(option.price)}
                      </strong>
                    </label>
                  ))}
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#817586]">
                  Free shipping applies at{" "}
                  {formatCartMoney(CART_SETTINGS.freeShippingThreshold)}{" "}
                  merchandise subtotal.
                </p>
              </section>
              <section
                aria-label="Payment"
                className="rounded-[22px] border border-[#EEE6EF] p-5 sm:p-7"
              >
                <SectionHeading
                  icon={Banknote}
                  step="04"
                  title="Payment"
                  subtitle="No card details are needed."
                />
                {paymentMethod ? (
                  <div className="border-primary/30 flex items-center gap-4 rounded-2xl border bg-[#FCF9FC] p-4">
                    <Banknote size={20} className="text-primary shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#29232D]">
                        {PAYMENT_LABELS[paymentMethod]?.title ?? paymentMethod}
                      </p>
                      <p className="mt-1 text-xs text-[#817586]">
                        {PAYMENT_LABELS[paymentMethod]?.description}
                      </p>
                    </div>
                    <Check size={16} className="text-primary shrink-0" />
                  </div>
                ) : (
                  <p className="text-sm text-[#817586]">No payment method is available right now.</p>
                )}
              </section>
              <section
                aria-label="Research acknowledgement"
                className="rounded-[22px] border border-[#EEE6EF] p-5 sm:p-7"
              >
                <div className="flex items-start gap-3">
                  <input
                    id="consent"
                    type="checkbox"
                    checked={consent}
                    onChange={(event) => {
                      setConsent(event.target.checked);
                      setErrors((old) => ({ ...old, consent: undefined }));
                      setSubmitError(null);
                    }}
                    className="mt-1 size-4 accent-[#55205F]"
                  />
                  <label
                    htmlFor="consent"
                    className="text-sm leading-relaxed text-[#514653]"
                  >
                    I understand that these products are intended for laboratory
                    research use only and are not for human or veterinary use.
                  </label>
                </div>
                {errors.consent && (
                  <p className="mt-2 text-xs text-red-600">{errors.consent}</p>
                )}
                <button
                  type="button"
                  onClick={() => void placeOrder()}
                  disabled={placing || busy}
                  className="group relative mt-6 flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-[linear-gradient(110deg,var(--color-primary),var(--color-secondary))] px-5 text-sm font-semibold text-white shadow-md transition-all duration-500 ease-out enabled:hover:-translate-y-0.5 enabled:hover:shadow-lg disabled:cursor-wait disabled:opacity-70"
                >
                  <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(110deg,var(--color-primary-dark),var(--color-primary))] opacity-0 transition-opacity duration-500 ease-in-out group-hover:opacity-100" />
                  <span className="relative z-10">
                    {placing ? "Placing your order…" : `Place order · ${formatCartMoney(estimatedTotal)}`}
                  </span>
                  <ArrowRight
                    size={17}
                    className="relative z-10 transition-transform duration-300 ease-out group-hover:translate-x-1"
                  />
                </button>
                {submitError && (
                  <p
                    role="alert"
                    className="mt-4 rounded-xl border border-red-100 bg-red-50 p-3 text-xs leading-relaxed font-medium text-red-700"
                  >
                    {submitError}
                  </p>
                )}
              </section>
            </div>
            <aside
              aria-label="Order summary"
              className="overflow-hidden rounded-[22px] border border-[#EEE6EF] bg-white lg:sticky lg:top-[105px]"
            >
              <div className="flex items-center justify-between border-b border-[#EEE6EF] px-5 py-5 sm:px-6">
                <div>
                  <h2 className="font-heading text-xl font-bold text-[#29232D]">
                    Order summary
                  </h2>
                  <p className="mt-1 text-sm text-[#817586]">
                    Review products before payment
                  </p>
                </div>
              </div>
              <div className="max-h-[350px] space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
                {items.map((item) => (
                  <article key={item.key} className="flex items-center gap-3">
                    <div className="relative size-[72px] shrink-0 overflow-hidden rounded-xl bg-[#F6E5F7]">
                      {item.image && (
                        <Image
                          src={item.image}
                          alt={item.name}
                          fill
                          sizes="72px"
                          className="object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/products/${item.slug}`}
                        className="font-heading hover:text-primary text-sm font-bold text-[#29232D]"
                      >
                        {item.name}
                      </Link>
                      <p className="mt-1 text-xs text-[#817586]">
                        {item.variantLabel}
                      </p>
                      <p className="mt-1 text-[11px] text-[#96899A]">
                        {item.quantity} × {formatCartMoney(item.price)}
                      </p>
                    </div>
                    <strong className="text-primary shrink-0 text-xs">
                      {formatCartMoney(item.price * item.quantity)}
                    </strong>
                  </article>
                ))}
              </div>
              <div className="space-y-5 border-t border-[#EEE6EF] px-5 py-5 sm:px-6">
                <FreeShippingProgress compact />
                <dl className="space-y-3 text-sm">
                  <div className="flex justify-between text-[#817586]">
                    <dt>Subtotal</dt>
                    <dd className="font-semibold text-[#29232D]">
                      {formatCartMoney(subtotal)}
                    </dd>
                  </div>
                  <div className="flex justify-between text-[#817586]">
                    <dt>Shipping</dt>
                    <dd className="font-semibold text-[#29232D]">
                      {shippingText}
                    </dd>
                  </div>
                  <div className="flex justify-between text-[#817586]">
                    <dt>Taxes</dt>
                    <dd>Not calculated</dd>
                  </div>
                </dl>
                <div className="flex items-center justify-between border-t border-[#EEE6EF] pt-5">
                  <div>
                    <p className="font-heading text-base font-semibold text-[#29232D]">
                      Estimated total
                    </p>
                  </div>
                  <strong className="font-heading text-primary text-2xl font-bold tracking-[-0.04em]">
                    {formatCartMoney(estimatedTotal)}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => void placeOrder()}
                  disabled={placing || busy}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(110deg,var(--color-primary),var(--color-secondary))] text-sm font-semibold text-white shadow-md transition-opacity hover:opacity-95 disabled:cursor-wait disabled:opacity-70"
                >
                  <LockKeyhole size={16} /> {placing ? "Placing your order…" : "Place order"}
                </button>
                <p className="flex items-center justify-center gap-2 text-sm text-[#96899A]">
                  <ShieldCheck size={14} /> Pay with cash when your order is delivered
                </p>
              </div>
            </aside>
          </div>
        )}
        <p className="mt-10 flex items-center justify-center gap-2 text-xs text-[#96899A]">
          <FlaskConical size={15} /> For laboratory research use only
        </p>
      </div>
    </main>
  );
}
