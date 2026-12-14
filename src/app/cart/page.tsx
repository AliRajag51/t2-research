import CartPageClient, { type CheckoutNotice } from "./CartPageClient";

export const metadata = {
  title: "Your Research Cart | T2 Research Labs",
  description: "Review and update your research cart.",
};

export default async function CartPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { notice } = await searchParams;
  const known: CheckoutNotice | undefined =
    notice === "empty" || notice === "unavailable" ? notice : undefined;
  return <CartPageClient notice={known} />;
}
