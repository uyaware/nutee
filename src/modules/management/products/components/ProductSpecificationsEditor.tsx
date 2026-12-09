import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Box, Button, Chip, MenuItem, Stack, TextField, Tooltip, Typography } from "@mui/material";
import AddRounded from "@mui/icons-material/AddRounded";
import { api } from "@/app/services";
import { AdminSection } from "@/modules/management/components/AdminUI";
import type { ManagementProduct } from "@/modules/management/products/model/managementProduct";
import { ErrorState } from "@/shared/components/Feedback";
import { reportSuccessToast } from "@/shared/lib/successToast";

export function ProductSpecificationsEditor({ product, onSaved }: {
    product: ManagementProduct;
    onSaved: () => Promise<void>;
}) {
    const [name, setName] = useState("");
    const [value, setValue] = useState("");
    const groups = [...new Set(product.specificationOptions.map((option) => option.name))];
    const used = new Set(product.variants.flatMap((variant) => variant.specifications.map((spec) => spec.specificationId)));
    const add = useMutation({
        mutationFn: () => api.request(`/management/products/${product.id}/specifications`, {
            method: "POST", body: { name: name.trim(), value: value.trim() },
        }),
        onSuccess: async () => {
            setValue("");
            reportSuccessToast("Đã thêm giá trị thông số.");
            await onSaved();
        },
    });
    const remove = useMutation({
        mutationFn: (specificationId: number) => api.request<void>(
            `/management/products/${product.id}/specifications/${specificationId}`, { method: "DELETE" },
        ),
        onSuccess: async () => {
            reportSuccessToast("Đã xóa giá trị thông số.");
            await onSaved();
        },
    });
    return (
        <AdminSection title="Thông số sản phẩm" description="Định nghĩa các nhóm và giá trị được phép trước khi tạo biến thể.">
            {add.isError && <ErrorState error={add.error} />}
            {remove.isError && <ErrorState error={remove.error} />}
            {groups.map((group) => (
                <Box key={group}>
                    <Typography fontWeight={600} gutterBottom>{group}</Typography>
                    <Stack direction="row" gap={1} flexWrap="wrap">
                        {product.specificationOptions.filter((option) => option.name === group).map((option) => (
                            <Tooltip key={option.specificationId} title={used.has(option.specificationId) ? "Đang được biến thể sử dụng" : ""}>
                                <Chip label={option.value} disabled={remove.isPending}
                                    onDelete={used.has(option.specificationId) ? undefined : () => remove.mutate(option.specificationId)} />
                            </Tooltip>
                        ))}
                    </Stack>
                </Box>
            ))}
            <Stack component="form" spacing={2} onSubmit={(event) => {
                event.preventDefault();
                if (name.trim() && value.trim()) add.mutate();
            }}>
                <TextField required label="Nhóm thông số" value={name} select={product.variants.length > 0}
                    onChange={(event) => setName(event.target.value)} slotProps={{ htmlInput: { maxLength: 255 } }}
                    helperText={product.variants.length > 0 ? "Có thể thêm giá trị vào các nhóm đã định nghĩa." : "Ví dụ: ram, storage, color."}>
                    {product.variants.length > 0 && groups.map((group) => <MenuItem key={group} value={group}>{group}</MenuItem>)}
                </TextField>
                <TextField required label="Giá trị được phép" value={value} onChange={(event) => setValue(event.target.value)} />
                <Button type="submit" variant="outlined" startIcon={<AddRounded />}
                    disabled={add.isPending || !name.trim() || !value.trim()}>Thêm giá trị</Button>
            </Stack>
        </AdminSection>
    );
}
