import LegalPage from "@/components/LegalPage";

export const metadata = {
  title: "Shipping Policy",
  description:
    "Learn about T² Research Labs order processing, domestic shipping rates, delivery, and shipment tracking.",
};

const sections = [
  {
    title: "Shipping Coverage",
    paragraphs: [
      "T² Research Labs is committed to providing secure and reliable delivery of research compounds. All orders are carefully prepared and packaged to maintain product integrity during transit.",
      "We currently offer domestic shipping within the United States.",
    ],
  },
  {
    title: "Order Processing & Dispatch",
    paragraphs: [
      "Orders are typically processed and dispatched within 1–2 business days following payment confirmation.",
      "Orders placed on weekends or public holidays are processed on the next available business day. Processing times may vary during periods of high demand.",
    ],
  },
  {
    title: "Shipping Rates & Free Delivery",
    paragraphs: [
      "We offer straightforward shipping rates with complimentary standard delivery for qualifying purchases.",
    ],
    items: [
      "FedEx Ground Shipping: $15 per order within the United States.",
      "FedEx Priority Shipping (2-Day): $25 per order within the United States.",
      "Free FedEx Ground Shipping: Available on orders over $250.",
      "Applicable shipping charges are displayed at checkout before order confirmation.",
    ],
  },
  {
    title: "Delivery & Order Tracking",
    paragraphs: [
      "Delivery times may vary depending on your destination, carrier availability, and external circumstances.",
      "Once your order has been dispatched, you can monitor its progress using the available shipment tracking information.",
      "Customers are responsible for providing accurate and complete shipping details to help ensure successful delivery.",
    ],
  },
  {
    title: "Shipping Issues & Assistance",
    paragraphs: [
      "If you experience a delivery delay, receive a damaged package, or encounter another shipment-related issue, please contact our support team with your order number.",
      "Lost, damaged, or incorrect shipments are handled in accordance with our Refund & Reship Policy and applicable law.",
      "For further assistance, reach out to the T² Research Labs team through our Contact page.",
    ],
  },
];

export default function ShippingPolicyPage() {
  return (
    <LegalPage
      title="Shipping Policy"
      sections={sections}
      lastUpdated="December 9, 2026"
    />
  );
}
