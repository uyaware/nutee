import { expect, test } from "@playwright/test";
import type { ManagementProduct } from "../../src/modules/management/products/model/managementProduct";

test("defines product metadata then saves a complete variant using specification IDs", async ({ page }) => {
    const product: ManagementProduct = {
        id: 7, name: "Metadata product", description: "", published: false,
        brandId: null, categoryIds: [], defaultVariantId: null,
        updatedAt: "2026-12-10T00:00:00Z", images: [], variants: [], specificationOptions: [],
    };
    const variantWrites: { specificationIds: number[] }[] = [];
    await page.route("**/api/v1/**", async (route) => {
        const request = route.request();
        const path = new URL(request.url()).pathname.replace("/api/v1", "");
        if (path === "/auth/me") return route.fulfill({ json: {
            id: "00000000-0000-0000-0000-000000000001", username: "metadata_admin",
            email: "metadata@example.invalid", fullName: "Metadata Admin", role: "ADMIN",
            emailVerified: true, imageUrl: null,
        } });
        if (path === "/auth/csrf") return route.fulfill({ json: { token: "csrf", headerName: "X-XSRF-TOKEN" } });
        if (path.includes("/taxonomy/")) return route.fulfill({ json: [] });
        if (request.method() === "POST") {
            expect((await request.allHeaders())["x-xsrf-token"]).toBe("csrf");
            if (path.endsWith("/specifications")) {
                product.specificationOptions.push({ specificationId: 101 + product.specificationOptions.length, ...request.postDataJSON() });
            } else if (path.endsWith("/variants")) {
                const body = request.postDataJSON();
                variantWrites.push(body);
                product.variants.push({ ...body, id: 11,
                    specifications: product.specificationOptions.filter((option) => body.specificationIds.includes(option.specificationId)),
                });
            }
        }
        return route.fulfill({ json: product });
    });
    await page.goto("/management/products/7/edit");
    await expect(page.getByText("Thông số sản phẩm", { exact: true })).toBeVisible();
    for (const [name, value] of [["ram", "8 GB"], ["ram", "16 GB"], ["color", "Black"]]) {
        await page.getByRole("textbox", { name: "Nhóm thông số" }).fill(name);
        await page.getByRole("textbox", { name: "Giá trị được phép" }).fill(value);
        await page.getByRole("button", { name: "Thêm giá trị", exact: true }).click();
        await expect(page.getByRole("textbox", { name: "Giá trị được phép" })).toHaveValue("");
    }
    await page.getByRole("button", { name: "Thêm biến thể", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox", { name: "SKU", exact: true }).fill("META-001");
    await dialog.getByRole("spinbutton", { name: "Giá bán", exact: true }).fill("100");
    await dialog.getByRole("spinbutton", { name: "Tồn kho", exact: true }).fill("2");
    await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(dialog.getByText("Chọn một giá trị cho nhóm thông số này.")).toHaveCount(2);
    expect(variantWrites).toHaveLength(0);
    await dialog.getByRole("combobox", { name: "ram", exact: true }).click();
    await page.getByRole("option", { name: "16 GB", exact: true }).click();
    await dialog.getByRole("combobox", { name: "color", exact: true }).click();
    await page.getByRole("option", { name: "Black", exact: true }).click();
    await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(dialog).toBeHidden();
    expect(variantWrites).toHaveLength(1);
    expect(variantWrites[0].specificationIds.toSorted()).toEqual([102, 103]);
    await expect(page.getByText("ram: 16 GB · color: Black", { exact: true })).toBeVisible();
});
