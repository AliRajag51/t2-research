import Link from "next/link";
import { ArrowRight, Banknote, CircleCheck, FlaskConical, Mail } from "lucide-react";
import { formatMoney } from "@/data/product-detail-config";
import { readConfirmedOrder } from "@/server/order";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Order received",
  robots: { index: false, follow: false },
};

/* Shown after "Place order". The order is read back from WooCommerce (the source
   of truth) using the short-lived sealed `t2_order` cookie set at checkout. */
export default async function OrderConfirmationPage() {
  const order = await readConfirmedOrder();

  return (
    <main className="min-h-[70vh] px-4 pt-10 pb-16 sm:px-6 lg:px-10">
      <section className="mx-auto max-w-2xl rounded-[22px] border border-[#EEE6EF] p-7 sm:p-10">
        <div className="text-center">
          <span className="text-primary mx-auto grid size-16 place-items-center rounded-2xl bg-[#F6E5F7]">
            <CircleCheck size={30} />
          </span>
          <p className="text-secondary mt-6 mb-3 text-[11px] font-semibold tracking-[0.14em] uppercase">
            T² Research Labs
          </p>
          <h1 className="section-heading">
            Thank you<span className="text-secondary">.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-[#817586]">
            {order
              ? `Your order #${order.number} has been received.`
              : "Your order has been received."}
          </p>
        </div>

        {order && (
          <div className="mt-8 space-y-5">
            <ul className="divide-y divide-[#EEE6EF] rounded-2xl border border-[#EEE6EF]">
              {order.items.map((item, index) => (
                <li key={`${item.name}-${index}`} className="flex justify-between gap-4 px-4 py-3 text-sm">
                  <span className="text-[#29232D]">
                    {item.name} <span className="text-[#817586]">× {item.quantity}</span>
                  </span>
                  <span className="font-semibold text-[#29232D]">{formatMoney(item.total)}</span>
                </li>
              ))}
            </ul>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between text-[#817586]">
                <dt>Subtotal</dt>
                <dd className="font-semibold text-[#29232D]">{formatMoney(order.subtotal)}</dd>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-[#817586]">
                  <dt>Discount</dt>
                  <dd className="font-semibold text-[#29232D]">-{formatMoney(order.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between text-[#817586]">
                <dt>Shipping</dt>
                <dd className="font-semibold text-[#29232D]">
                  {order.shipping === 0 ? "FREE" : formatMoney(order.shipping)}
                </dd>
              </div>
              {order.tax > 0 && (
                <div className="flex justify-between text-[#817586]">
                  <dt>Tax</dt>
                  <dd className="font-semibold text-[#29232D]">{formatMoney(order.tax)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-[#EEE6EF] pt-3">
                <dt className="font-heading font-semibold text-[#29232D]">Total</dt>
                <dd className="font-heading text-primary text-xl font-bold">{formatMoney(order.total)}</dd>
              </div>
            </dl>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#EEE6EF] bg-[#FCF9FC] px-4 py-3 text-xs leading-relaxed text-[#514653]">
                <p className="mb-1 font-semibold text-[#29232D]">Delivery address</p>
                {order.shipTo.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
              <div className="rounded-xl border border-[#EEE6EF] bg-[#FCF9FC] px-4 py-3 text-xs leading-relaxed text-[#514653]">
                <p className="mb-1 flex items-center gap-1.5 font-semibold text-[#29232D]">
                  <Banknote size={14} className="text-primary" /> Cash on delivery
                </p>
                <p>Please have {formatMoney(order.total)} ready when your order arrives.</p>
              </div>
            </div>
          </div>
        )}

        <p className="mx-auto mt-6 flex max-w-md items-start justify-center gap-2 rounded-xl border border-[#EEE6EF] bg-[#FCF9FC] px-4 py-3 text-left text-xs leading-relaxed text-[#514653]">
          <Mail size={16} className="text-primary mt-0.5 shrink-0" />
          An order confirmation with your order details has been sent to your
          email address.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href="/shop" className="btn-primary">
            Continue shopping <ArrowRight size={16} />
          </Link>
          <Link
            href="/track-order"
            className="border-primary/20 text-primary hover:border-primary inline-flex items-center gap-2 rounded-full border px-5 py-3 text-xs font-semibold transition-colors"
          >
            Track your order
          </Link>
        </div>
        <p className="mt-8 flex items-center justify-center gap-2 text-xs text-[#96899A]">
          <FlaskConical size={15} /> For laboratory research use only
        </p>
      </section>
    </main>
  );
}
