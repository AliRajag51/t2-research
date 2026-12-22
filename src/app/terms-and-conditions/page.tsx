import LegalPage from "@/components/LegalPage";

export const metadata = {
  title: "Terms & Conditions",
  description:
    "Understand the terms governing purchases, research use, and customer responsibilities at T² Research Labs.",
};

const sections = [
  {
    title: "Research Use & Eligibility",
    paragraphs: [
      "By accessing the T² Research Labs website or placing an order, you agree to these Terms & Conditions.",
      "All products are supplied exclusively for scientific, analytical, and laboratory research. Our compounds are not intended for human or animal consumption, clinical applications, or therapeutic use.",
      "By purchasing from our website, you confirm that you are at least 18 years of age and acquiring products for legitimate research purposes.",
    ],
    items: [
      "Follow appropriate laboratory safety and handling procedures.",
      "Comply with applicable laws and regulations.",
      "Maintain appropriate product storage conditions.",
      "Refrain from personal or unauthorized product use.",
    ],
  },
  {
    title: "Products, Orders & Payments",
    paragraphs: [
      "We strive to provide accurate product descriptions, specifications, pricing, and available laboratory documentation. Analytical results and Certificates of Analysis may vary between products and batches.",
      "All orders are subject to product availability and acceptance. We reserve the right to decline or cancel orders involving pricing errors, inventory limitations, suspected fraud, or violations of these terms, subject to applicable law.",
      "All prices are displayed in United States Dollars (USD) unless otherwise specified. Applicable shipping charges, taxes, and discounts are presented during checkout.",
    ],
  },
  {
    title: "Shipping, Refunds & Replacements",
    paragraphs: [
      "Orders are processed and dispatched in accordance with our Shipping Policy. Delivery estimates are approximate and may be affected by circumstances beyond our reasonable control.",
      "Customers are responsible for providing accurate and complete shipping information when placing an order.",
      "Returns, refunds, and replacement requests are handled according to our Refund & Reship Policy and applicable law. Please notify our support team promptly regarding damaged, missing, or incorrect shipments.",
    ],
  },
  {
    title: "Website Use, Privacy & Ownership",
    paragraphs: [
      "Customers are responsible for maintaining the security of their account credentials and reporting suspected unauthorized access.",
      "Our website branding, logos, imagery, graphics, and written materials are owned by or licensed to T² Research Labs. Unauthorized reproduction, distribution, or commercial use is prohibited unless permitted by the relevant rights holder or applicable law.",
      "Personal information collected through our website is managed in accordance with our Privacy Policy.",
    ],
  },
  {
    title: "Liability, Policy Updates & Support",
    paragraphs: [
      "T² Research Labs does not guarantee specific experimental outcomes. Research results depend on laboratory conditions, methodology, and handling procedures.",
      "To the extent permitted by applicable law, we are not responsible for losses resulting from improper storage, unauthorized applications, or misuse of research compounds. Nothing in these terms excludes liability where prohibited by law.",
      "These Terms & Conditions may be revised periodically to reflect changes in our operations or applicable legal requirements. Updated terms will be published on this page.",
      "For questions regarding these terms, please contact the T² Research Labs support team through our Contact page.",
    ],
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms & Conditions"
      sections={sections}
      lastUpdated="December 9, 2026"
    />
  );
}
