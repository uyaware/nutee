import { describe, expect, it, vi } from "vitest";
import { createCatalogService } from "@/modules/catalog/api/catalogService";
import { createApiClient } from "@/shared/api/apiClient";
import { parseCatalogFilters } from "@/modules/catalog/model/filters";

const categories = [
    { id: 20, name: "Laptop", parentId: null },
    { id: 22, name: "Văn phòng", parentId: 20 },
];
const product = {
    id: 7,
    defaultVariantId: 12,
    name: "Laptop 7",
    description: "Thông tin sản phẩm",
    avgRating: 4.5,
    soldCount: 35,
    reviewCount: 12,
    price: 200,
    maxPrice: 200,
    stock: 3,
    updatedAt: "2026-10-30T00:00:00Z",
    brands: [{ id: 4, name: "Brand" }],
    categories: [categories[1]],
    specifications: [
        { specificationId: 1, name: "kind", value: "laptop" },
        { specificationId: 2, name: "color", value: "Đen" },
        { specificationId: 4, name: "configuration", value: "16 GB RAM" },
        { specificationId: 6, name: "ram", value: "16 GB" },
    ],
    specificationOptions: [
        { specificationId: 1, name: "kind", value: "laptop" },
        { specificationId: 2, name: "color", value: "Đen" },
        { specificationId: 3, name: "configuration", value: "8 GB RAM" },
        { specificationId: 4, name: "configuration", value: "16 GB RAM" },
        { specificationId: 5, name: "ram", value: "8 GB" },
        { specificationId: 6, name: "ram", value: "16 GB" },
        { specificationId: 7, name: "ram", value: "32 GB" },
    ],
    variants: [
        {
            id: 11,
            sku: "SKU-A",
            price: 150,
            quantity: 0,
            imageId: 8,
            specifications: [
                { specificationId: 1, name: "kind", value: "laptop" },
                { specificationId: 5, name: "ram", value: "8 GB" },
                { specificationId: 3, name: "configuration", value: "8 GB RAM" },
            ],
        },
        {
            id: 12,
            sku: "SKU-B",
            price: 200,
            quantity: 3,
            imageId: 9,
            specifications: [
                { specificationId: 1, name: "kind", value: "laptop" },
                { specificationId: 6, name: "ram", value: "16 GB" },
                { specificationId: 4, name: "configuration", value: "16 GB RAM" },
            ],
        },
    ],
    images: [
        { id: 8, url: "/images/laptop-overview.svg", primary: true },
        { id: 9, url: "/images/laptop.svg", primary: false },
    ],
};

function setup() {
    const fetch = vi.fn<typeof globalThis.fetch>(async (url) => {
        const path = new URL(String(url), "http://localhost").pathname;
        const data = path.endsWith("/facets")
            ? {
                  brands: product.brands,
                  categories,
                  specifications: [{ name: "ram", values: ["16 GB"] }],
              }
            : path.endsWith("/categories")
              ? categories
              : path.endsWith("/7")
                ? product
                : { content: [product], page: 1, size: 12, totalElements: 20 };
        return new Response(JSON.stringify(data));
    });
    return { fetch, catalog: createCatalogService(createApiClient({ fetch })) };
}

describe("catalog API contract", () => {
    it("loads brands for the requested category", async () => {
        const { fetch, catalog } = setup();
        await expect(catalog.categoryBrands("22")).resolves.toEqual([{ id: "4", name: "Brand" }]);
        const request = new URL(String(fetch.mock.calls[0][0]), "http://localhost");
        expect(request.pathname).toBe("/api/v1/products/facets");
        expect(request.searchParams.get("category")).toBe("22");
    });
    it("requests up to 15 featured products without duplicating the response", async () => {
        const { fetch, catalog } = setup();
        const featured = await catalog.featured();
        const request = new URL(String(fetch.mock.calls[0][0]), "http://localhost");
        expect(request.searchParams.get("size")).toBe("15");
        expect(request.searchParams.get("sort")).toBe("featured");
        expect(featured.map((item) => item.id)).toEqual(["7"]);
        expect(featured[0]).toMatchObject({ avgRating: 4.5, reviewCount: 12, soldCount: 35 });
    });
    it("sends filters to the backend and translates zero-based pages and numeric IDs for the existing UI", async () => {
        const { fetch, catalog } = setup();
        const page = await catalog.list(
            parseCatalogFilters(
                new URLSearchParams(
                    "q=Laptop&category=22&brand=4&spec.ram=16+GB&page=2&discounted=true",
                ),
            ),
        );
        const request = new URL(
            String(
                fetch.mock.calls.find(
                    ([url]) => !String(url).endsWith("/facets"),
                )![0],
            ),
            "http://localhost",
        );
        expect(request.searchParams.get("page")).toBe("1");
        expect(request.searchParams.get("brand")).toBe("4");
        expect(request.searchParams.get("spec.ram")).toBe("16 GB");
        expect(request.searchParams.get("discounted")).toBe("true");
        expect(request.searchParams.get("sort")).toBe("best-selling");
        const facetsRequest = new URL(String(fetch.mock.calls.find(([url]) => String(url).includes("/products/facets"))![0]), "http://localhost");
        expect(facetsRequest.searchParams.get("category")).toBe("22");
        expect(page).toMatchObject({
            page: 2,
            total: 20,
            items: [{ id: "7", price: 200, sku: "SKU-B", brandId: "4" }],
        });
        expect(page.items[0].specifications[0].key).toBe("configuration");
    });
    it("uses database variants, image IDs and parent categories in product details", async () => {
        const { catalog } = setup();
        const detail = await catalog.detail("7");
        expect(detail.defaultVariantId).toBe(12);
        expect(detail.specificationOptions).toContainEqual({ specificationId: 7, key: "ram", label: "RAM", value: "32 GB" });
        expect(detail.variants[0]).toMatchObject({
            id: 11,
            imageId: 8,
            specifications: [
                { specificationId: 3, key: "configuration", value: "8 GB RAM" },
                { specificationId: 5, key: "ram", value: "8 GB" },
            ],
        });
        expect(detail.variants[1]).toMatchObject({
            id: 12,
            imageId: 9,
            specifications: [
                { key: "configuration", value: "16 GB RAM" },
                { key: "ram", value: "16 GB" },
            ],
        });
        expect(detail.breadcrumb.map((item) => item.id)).toEqual(["20", "22"]);
        expect(detail.images[0]).toMatchObject({
            id: "8",
            productId: "7",
            url: "/images/laptop-overview.svg",
        });
        expect(detail.imageUrl).toBe("/images/laptop.svg");
        expect(
            detail.specifications.find((spec) => spec.key === "ram")?.value,
        ).toBe("16 GB");
    });
    it("reports API failures instead of falling back to empty or local data", async () => {
        const { fetch, catalog } = setup();
        fetch.mockRejectedValue(new TypeError("offline"));
        await expect(catalog.featured()).rejects.toMatchObject({
            code: "NETWORK",
        });
    });
});
