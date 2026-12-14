import { notFound } from "next/navigation";
import { getCatalog, getProductBySlug } from "@/server/catalog";
import ProductDetails from "@/components/ProductDetails";

export const revalidate = 3600;

export async function generateStaticParams() {
  const products = await getCatalog();
  return products
    .filter((product) => product.active !== false)
    .map((product) => ({
      slug: product.slug,
    }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const product = await getProductBySlug(slug);

  if (!product) {
    return {
      title: "Product Not Found | T² Research Labs",
    };
  }

  return {
    title: `${product.name} | T² Research Labs`,
    description:
      product.description ||
      `${product.name} — For laboratory research use only.`,
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const product = await getProductBySlug(slug);

  if (!product) notFound();

  return <ProductDetails product={product} />;
}
