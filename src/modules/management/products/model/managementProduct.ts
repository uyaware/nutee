export type ProductImage = { id: number; url: string; primary: boolean };
export type Specification = { specificationId: number; name: string; value: string };
export type ProductVariant = { id: number; sku: string; price: number; quantity: number; imageId: number | null; specifications: Specification[] };
export type ManagementProduct = {
    id: number;
    name: string;
    description: string | null;
    published: boolean;
    brandId: number | null;
    categoryIds: number[];
    defaultVariantId: number | null;
    updatedAt: string;
    images: ProductImage[];
    variants: ProductVariant[];
    specificationOptions: Specification[];
};
export type ProductSummary = Pick<ManagementProduct, "id" | "name" | "published" | "updatedAt"> & {
    imageUrl: string | null;
    brand: string | null;
    categories: string[];
    avgRating: number | null;
    soldCount: number | null;
};
export type ProductPage = { content: ProductSummary[]; totalElements: number; page: number; size: number };
export type TaxonomyOption = { id: number; name: string; parentId: number | null };
