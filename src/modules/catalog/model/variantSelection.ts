import type { ProductVariant, VariantSpecification } from "@/modules/catalog/model/types";

export type VariantSelection = Record<string, string>;

export function specificationGroups(variants: ProductVariant[], options?: VariantSpecification[]) {
    const groups = new Map<
        string,
        { key: string; label: string; values: { specificationId: number; value: string }[] }
    >();
    for (const spec of options ?? variants.flatMap((variant) => variant.specifications)) {
        const group = groups.get(spec.key) ?? {
            key: spec.key,
            label: spec.label,
            values: [],
        };
        if (!group.values.some((option) => option.specificationId === spec.specificationId))
            group.values.push({ specificationId: spec.specificationId, value: spec.value });
        groups.set(spec.key, group);
    }
    return [...groups.values()];
}

export function initialVariantSelection(
    variants: ProductVariant[],
    requestedId?: number,
): VariantSelection {
    const requested = variants.find((variant) => variant.id === requestedId);
    if (requested)
        return Object.fromEntries(
            requested.specifications.map((spec) => [spec.key, String(spec.specificationId)]),
        );
    return Object.fromEntries(
        specificationGroups(variants)
            .filter(
                (group) =>
                    group.values.length === 1 &&
                    variants.every((variant) =>
                        variant.specifications.some(
                            (spec) =>
                                spec.key === group.key &&
                                spec.specificationId === group.values[0].specificationId,
                        ),
                    ),
            )
            .map((group) => [group.key, String(group.values[0].specificationId)]),
    );
}

export function matchingVariants(
    variants: ProductVariant[],
    selection: VariantSelection,
) {
    return variants.filter((variant) =>
        Object.entries(selection).every(([key, specificationId]) =>
            variant.specifications.some(
                (spec) => spec.key === key && String(spec.specificationId) === specificationId,
            ),
        ),
    );
}

/** Một giá trị khả dụng khi ít nhất một biến thể khớp các lựa chọn còn lại. */
export function isVariantOptionAvailable(
    variants: ProductVariant[],
    selection: VariantSelection,
    key: string,
    value: string,
) {
    return (
        matchingVariants(variants, { ...selection, [key]: value }).length > 0
    );
}

export function isVariantSelectionComplete(
    variant: ProductVariant,
    selection: VariantSelection,
    options: VariantSpecification[] = variant.specifications,
) {
    const required = new Set(options.map((option) => option.key));
    return required.size === variant.specifications.length && variant.specifications.every(
        (spec) => required.has(spec.key) && selection[spec.key] === String(spec.specificationId),
    );
}
