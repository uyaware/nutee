import { describe, expect, it } from "vitest";
import {
    initialVariantSelection,
    isVariantOptionAvailable,
    isVariantSelectionComplete,
    matchingVariants,
    specificationGroups,
} from "@/modules/catalog/model/variantSelection";
import type { ProductVariant } from "@/modules/catalog/model/types";

const variant = (
    id: number,
    color: string,
    ram: string,
    quantity = 1,
): ProductVariant => ({
    id,
    sku: `SKU-${id}`,
    price: id * 100,
    quantity,
    imageId: null,
    specifications: [
        { specificationId: color === "Đen" ? 1 : 2, key: "color", label: "Màu sắc", value: color },
        { specificationId: ram === "8 GB" ? 3 : 4, key: "ram", label: "RAM", value: ram },
    ],
});
const variants = [
    variant(1, "Đen", "8 GB"),
    variant(2, "Đen", "16 GB"),
    variant(3, "Trắng", "8 GB", 0),
];

describe("variant selection", () => {
    it("disables only incompatible combinations, while preserving sold-out choices", () => {
        expect(specificationGroups(variants).map((group) => group.key)).toEqual(
            ["color", "ram"],
        );
        expect(
            isVariantOptionAvailable(
                variants,
                { ram: "4" },
                "color",
                "2",
            ),
        ).toBe(false);
        expect(
            isVariantOptionAvailable(
                variants,
                { ram: "3" },
                "color",
                "2",
            ),
        ).toBe(true);
        expect(
            matchingVariants(variants, { color: "2", ram: "3" })[0]
                .quantity,
        ).toBe(0);
        expect(isVariantSelectionComplete(variants[0], { color: "1" })).toBe(
            false,
        );
    });
    it("restores an explicitly requested variant and preselects shared properties", () => {
        expect(initialVariantSelection(variants, 2)).toEqual({
            color: "1",
            ram: "4",
        });
        expect(initialVariantSelection([variants[0], variants[1]])).toEqual({
            color: "1",
        });
        expect(initialVariantSelection(variants)).toEqual({});
    });
    it("uses predefined IDs and keeps unassigned metadata values unavailable", () => {
        const unused = { specificationId: 5, key: "ram", label: "RAM", value: "32 GB" };
        const options = [...variants.flatMap((item) => item.specifications), unused];
        const groups = specificationGroups(variants, options);
        expect(groups.find((group) => group.key === "ram")?.values).toContainEqual({ specificationId: 5, value: "32 GB" });
        expect(isVariantOptionAvailable(variants, {}, "ram", "5")).toBe(false);
        expect(matchingVariants(variants, { ram: "999999" })).toEqual([]);
        expect(isVariantSelectionComplete(variants[0], { color: "1", ram: "3" })).toBe(true);
    });
    it("does not treat historical variants with missing metadata groups as complete", () => {
        const partial = { ...variants[0], specifications: variants[0].specifications.filter((spec) => spec.key === "color") };
        expect(isVariantSelectionComplete(partial, { color: "1" }, variants[0].specifications)).toBe(false);
    });
});
