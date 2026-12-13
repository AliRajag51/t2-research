import { redirect } from "next/navigation";

/* Checkout and the thank-you page live on WordPress (WooCommerce's own checkout,
   styled by NVM Headless Core). Old links to /checkout hand the cart over there. */
export default function CheckoutPage() {
  redirect("/api/checkout");
}
