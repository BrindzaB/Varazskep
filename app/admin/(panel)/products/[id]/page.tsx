import { notFound } from "next/navigation";
import Link from "next/link";
import ProductForm from "@/components/admin/ProductForm";
import VariantManager from "@/components/admin/VariantManager";
import GalleryManager from "@/components/admin/GalleryManager";
import {
  GALLERY_MAX_IMAGES,
  getProductByIdAdmin,
  getProductCategories,
} from "@/lib/services/product";
import { COLOR_MAP } from "@/lib/utils/colors";
import { photoSizeOptions } from "@/lib/designer/photoTemplates";

export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params,
}: {
  params: { id: string };
}) {
  const [product, categories] = await Promise.all([
    getProductByIdAdmin(params.id),
    getProductCategories(),
  ]);
  if (!product) notFound();

  return (
    <div>
      <main className="max-w-2xl mx-auto px-6 py-8">
        <div className="flex items-center gap-3 mb-6">
          <Link
            href="/admin/products"
            className="text-sm text-gray-500 hover:text-gray-900 transition-colors"
          >
            ← Termékek
          </Link>
          <span className="text-gray-300">/</span>
          <span className="text-sm text-gray-600">{product.name}</span>
        </div>
        <h1 className="text-2xl font-semibold text-gray-900 mb-6">Termék szerkesztése</h1>
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <ProductForm
            productId={product.id}
            categorySuggestions={categories}
            initialValues={{
              name: product.name,
              slug: product.slug,
              description: product.description ?? "",
              imageUrl: product.imageUrl ?? "",
              category: product.category ?? "",
              mockupType: product.mockupType ?? "",
              active: product.active,
              orderFormOnly: product.orderFormOnly,
            }}
          />
        </div>

        <div className="mt-6 bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="mb-1 text-sm font-semibold text-gray-700">Galéria képek</h2>
          <p className="mb-4 text-xs text-gray-500">
            További fotók a termékoldalra, a fő kép után bélyegképként (pl. hangulatképek).
            A sorrend a nyilakkal állítható; minden változás azonnal mentődik.
          </p>
          <GalleryManager
            productId={product.id}
            initialImages={product.galleryImages}
            maxImages={GALLERY_MAX_IMAGES}
          />
        </div>

        <div className="mt-6 bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="mb-1 text-sm font-semibold text-gray-700">Variánsok</h2>
          <p className="mb-4 text-xs text-gray-500">
            Szín / méret kombinációk árral, készlettel és csomagsúllyal. Legalább
            egy variáns kell ahhoz, hogy a termék megvásárolható legyen.
          </p>
          <VariantManager
            productId={product.id}
            initialVariants={product.variants.map((v) => ({
              id: v.id,
              color: v.color,
              size: v.size,
              price: v.price,
              stock: v.stock,
              weightGrams: v.weightGrams,
              imageUrl: v.imageUrl,
            }))}
            colorSuggestions={Object.keys(COLOR_MAP)}
            sizeOptions={photoSizeOptions(product.mockupType)}
            quotePriceAllowed={product.orderFormOnly}
          />
        </div>
      </main>
    </div>
  );
}
