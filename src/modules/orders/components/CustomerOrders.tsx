import { useState } from "react";
import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogContentText,
    DialogTitle,
    Divider,
    Pagination,
    Paper,
    Stack,
    Tab,
    Tabs,
    TextField,
    Typography,
} from "@mui/material";
import ArrowBackRounded from "@mui/icons-material/ArrowBackRounded";
import PaymentsOutlined from "@mui/icons-material/PaymentsOutlined";
import { alpha } from "@mui/material/styles";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { services } from "@/app/services";
import { useSession } from "@/modules/auth/hooks/useSession";
import { useOrder } from "@/modules/orders/hooks/useOrder";
import { paymentLabels } from "@/modules/orders/model/api";
import {
    OrderTotals,
} from "@/modules/checkout/components/CheckoutSummary";
import {
    EmptyState,
    ErrorState,
    LoadingState,
} from "@/shared/components/Feedback";
import { dateTime, money } from "@/shared/lib/format";
import { OrderHistoryPanel } from "@/modules/orders/components/OrderHistoryPanel";
import { OrderDetailProducts } from "@/modules/orders/components/OrderDetailProducts";
import { StatusBadge } from "@/shared/components/StatusBadge";
import { paymentStatusColor } from "@/shared/lib/paymentStatusColor";

const statuses = [
    ["all", "Tất cả"],
    ["pending", "Chờ xác nhận"],
    ["confirmed", "Đã xác nhận"],
    ["packing", "Đóng gói"],
    ["shipping", "Đang giao"],
    ["delivered", "Đã giao"],
    ["cancelled", "Đã hủy"],
];
const statusLabel = (status: string) =>
    statuses.find((row) => row[0] === status)?.[1] ?? status;

export function CustomerOrderHistory({
    compact = false,
}: {
    compact?: boolean;
}) {
    const session = useSession("customer");
    const [params, setParams] = useSearchParams();
    const status = compact ? "all" : (params.get("status") ?? "all");
    const search = compact ? "" : (params.get("q") ?? "");
    const page = compact ? 0 : Math.max(0, Number(params.get("page")) || 0);
    const query = useQuery({
        queryKey: [
            "customer",
            session.data?.id,
            "orders",
            { page, status, search },
        ],
        queryFn: () => services.orders.list(page, status, search),
        enabled: !!session.data,
        retry: false,
    });
    const update = (key: string, value: string) => {
        const next = new URLSearchParams(params);
        next.delete("page");
        if (value && value !== "all") next.set(key, value);
        else next.delete(key);
        setParams(next, { replace: true });
    };
    return (
        <Stack spacing={3}>
            <Box>
                <Typography
                    variant={compact ? "h3" : "h1"}
                    component={compact ? "h2" : "h1"}
                >
                    {compact ? "Đơn hàng gần đây" : "Đơn hàng của bạn"}
                </Typography>
                {!compact && (
                    <Typography color="text.secondary" sx={{ mt: 1 }}>
                        Theo dõi thông tin và trạng thái đơn hàng.
                    </Typography>
                )}
            </Box>
            {!compact && (
                <>
                    <Paper variant="outlined" sx={{ minWidth: 0 }}>
                        <Tabs
                            value={
                                statuses.some((row) => row[0] === status)
                                    ? status
                                    : "all"
                            }
                            onChange={(_, value: string) =>
                                update("status", value)
                            }
                            variant="scrollable"
                            scrollButtons="auto"
                            aria-label="Lọc trạng thái đơn hàng"
                        >
                            {statuses.map(([value, label]) => (
                                <Tab
                                    key={value}
                                    value={value}
                                    label={label}
                                    sx={{ minHeight: 52 }}
                                />
                            ))}
                        </Tabs>
                    </Paper>
                    <TextField
                        type="search"
                        label="Tìm theo mã đơn"
                        value={search}
                        onChange={(event) => update("q", event.target.value)}
                        placeholder="Nhập mã đơn hàng"
                        sx={{ maxWidth: 440 }}
                    />
                </>
            )}
            {query.isPending ? (
                <LoadingState />
            ) : query.isError ? (
                <ErrorState
                    error={query.error}
                    retry={() => void query.refetch()}
                />
            ) : !query.data.content.length ? (
                <Paper variant="outlined">
                    <EmptyState
                        title="Chưa có đơn trong mục này"
                        description="Chọn trạng thái khác hoặc xóa từ khóa để xem đơn hàng."
                    />
                    <Button onClick={() => setParams({})} sx={{ m: 2 }}>
                        Xem tất cả đơn hàng
                    </Button>
                </Paper>
            ) : (
                query.data.content
                    .slice(0, compact ? 5 : undefined)
                    .map((order) => (
                        <Paper
                            key={order.id}
                            component="article"
                            variant="outlined"
                            sx={{ overflow: "hidden", position: "relative", "&:focus-within": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 } }}
                        >
                            <Box component={Link} to={`/account/orders/${order.id}`} aria-label={`Xem chi tiết đơn ${order.code}`} sx={{ position: "absolute", inset: 0, zIndex: 1, borderRadius: "inherit" }} />
                            <Stack
                                direction={{ xs: "column", sm: "row" }}
                                gap={1.5}
                                justifyContent="space-between"
                                alignItems={{ xs: "flex-start", sm: "center" }}
                                sx={{
                                    p: 2,
                                    bgcolor: "background.default",
                                    borderBottom: "1px solid",
                                    borderColor: "divider",
                                }}
                            >
                                <Box>
                                    <Typography fontWeight={600}>
                                        Mã đơn hàng: {order.code}
                                    </Typography>
                                    <Typography
                                        variant="body2"
                                        color="text.secondary"
                                    >
                                        {dateTime(order.createdAt)}
                                    </Typography>
                                </Box>
                                <StatusBadge status={order.status} label={statusLabel(order.status)} />
                            </Stack>
                            <Stack spacing={2} sx={{ p: { xs: 2, sm: 3 } }}>
                                {!compact && (
                                    <>
                                        <Box sx={{ "& a": { position: "relative", zIndex: 2 } }}>
                                            <OrderDetailProducts items={order.items} boldUnitPrice />
                                        </Box>
                                        <Divider />
                                    </>
                                )}
                                    <Stack spacing={1} sx={{ width: "100%", minWidth: 0 }}>
                                        <Stack direction="row" justifyContent="space-between" gap={2} flexWrap="wrap">
                                            <Typography color="text.secondary">Phương thức thanh toán:</Typography>
                                            <Typography>{order.paymentMethod === "cod" ? "Thanh toán khi nhận hàng" : "Thanh toán bằng QR"}</Typography>
                                        </Stack>
                                        <Stack direction="row" justifyContent="space-between" alignItems="center" gap={2} flexWrap="wrap">
                                            <Typography color="text.secondary">Trạng thái thanh toán:</Typography>
                                            <StatusBadge kind="payment" status={order.paymentStatus} label={paymentLabels[order.paymentStatus] ?? order.paymentStatus} />
                                        </Stack>
                                        <Stack direction="row" justifyContent="space-between" gap={2}>
                                            <Typography color="text.secondary">Tổng tiền:</Typography>
                                            <Typography fontWeight={700}>{money(order.total)}</Typography>
                                        </Stack>
                                    </Stack>
                                    <Stack
                                        direction="row"
                                        gap={1}
                                        flexWrap="wrap"
                                        justifyContent={{ xs: "flex-start", sm: "flex-end" }}
                                    >
                                        {order.paymentMethod === "qr" &&
                                            order.paymentStatus !== "paid" &&
                                            order.status !== "cancelled" && (
                                                <Button
                                                    component={Link}
                                                    to={`/orders/${order.id}/payment`}
                                                    variant="contained"
                                                    sx={{ position: "relative", zIndex: 2 }}
                                                >
                                                    Thanh toán
                                                </Button>
                                            )}
                                    </Stack>
                            </Stack>
                        </Paper>
                    ))
            )}
            {!compact &&
                !!query.data &&
                query.data.totalElements > query.data.size && (
                    <Pagination
                        page={page + 1}
                        count={Math.ceil(
                            query.data.totalElements / query.data.size,
                        )}
                        onChange={(_, value) =>
                            update("page", String(value - 1))
                        }
                    />
                )}
            {compact && (
                <Button
                    component={Link}
                    to="/account/orders"
                    sx={{ alignSelf: "flex-start" }}
                >
                    Xem tất cả đơn hàng
                </Button>
            )}
        </Stack>
    );
}

export function CustomerOrderDetail() {
    const id = Number(useParams().id);
    const query = useOrder(id);
    const session = useSession("customer");
    const cache = useQueryClient();
    const [cancelOpen, setCancelOpen] = useState(false);
    const cancel = useMutation({
        mutationFn: () => services.orders.cancel(id),
        onSuccess: () => {
            setCancelOpen(false);
            void cache.invalidateQueries({
                queryKey: ["customer", session.data?.id],
            });
        },
    });
    if (!Number.isSafeInteger(id) || id < 1)
        return (
            <EmptyState
                title="Không tìm thấy đơn hàng"
                description="Kiểm tra mã đơn trong lịch sử mua hàng."
            />
        );
    if (query.isPending) return <LoadingState />;
    if (query.isError)
        return (
            <ErrorState
                error={query.error}
                retry={() => void query.refetch()}
            />
        );
    const order = query.data;
    const steps = statuses.slice(1, -1);
    const currentStep = steps.findIndex((row) => row[0] === order.status);
    const paymentColor = paymentStatusColor(order.paymentStatus);
    return (
        <Stack spacing={3}>
            <Button
                component={Link}
                to="/account/orders"
                startIcon={<ArrowBackRounded />}
                sx={{ alignSelf: "flex-start" }}
            >
                Về danh sách đơn hàng
            </Button>
            <Stack direction="row" gap={2} alignItems="center">
                <Typography variant="h1">Đơn hàng {order.code}</Typography>
            </Stack>
            <Typography color="text.secondary">
                Đặt lúc {dateTime(order.createdAt)}
            </Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 6fr) minmax(0, 4fr)" }, gap: 3, alignItems: "start" }}>
            <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
                <Stack spacing={3}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1.5} flexWrap="wrap">
                        <Typography variant="h2">Thông tin nhận hàng</Typography>
                        <StatusBadge prominent status={order.status} label={statusLabel(order.status)} />
                    </Stack>
                    <Typography>
                        {order.recipient} · {order.phone}
                    </Typography>
                    <Typography color="text.secondary">
                        {order.addressLine}
                    </Typography>
                    {order.note && (
                        <Typography>Ghi chú: {order.note}</Typography>
                    )}
                    <Divider />
                    <OrderDetailProducts items={order.items} />
                    {order.status === "delivered" && (
                        <Stack spacing={1}>
                            {order.items.map((item) => (
                                <Stack
                                    key={item.id}
                                    direction={{ xs: "column", sm: "row" }}
                                    gap={1}
                                >
                                    <Button
                                        component={Link}
                                        to={`/account/orders/${order.id}/review/${item.id}`}
                                        variant="outlined"
                                        sx={{ alignSelf: "flex-start" }}
                                    >
                                        Đánh giá: {item.name}
                                    </Button>
                                    <Button
                                        component={Link}
                                        to={`/account/after-sales/new?orderId=${order.id}&itemId=${item.id}`}
                                        variant="outlined"
                                        sx={{ alignSelf: "flex-start" }}
                                    >
                                        Bảo hành / đổi trả: {item.name}
                                    </Button>
                                </Stack>
                            ))}
                        </Stack>
                    )}
                    <Divider />
                    <OrderTotals quote={order} />
                    <Box sx={(theme) => ({ p: 2, borderRadius: 2, border: "1px solid", borderColor: paymentColor === "default" ? theme.palette.divider : alpha(theme.palette[paymentColor].main, 0.35), bgcolor: paymentColor === "default" ? theme.palette.action.hover : alpha(theme.palette[paymentColor].main, 0.08) })}>
                        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} flexWrap="wrap">
                            <Stack direction="row" spacing={1} alignItems="center"><PaymentsOutlined color="action" /><Typography fontWeight={700}>Thanh toán</Typography></Stack>
                            <StatusBadge kind="payment" status={order.paymentStatus} label={paymentLabels[order.paymentStatus] ?? order.paymentStatus} />
                        </Stack>
                        <Stack direction="row" justifyContent="space-between" gap={2} flexWrap="wrap" sx={{ mt: 1.5 }}>
                            <Typography variant="body2">{order.paymentMethod === "cod" ? "Thanh toán khi nhận hàng" : "Chuyển khoản qua payOS"}</Typography>
                            <Typography variant="body2" fontWeight={700}>{money(order.total)}</Typography>
                        </Stack>
                    </Box>
                    {order.paymentStatus === "review" && (
                        <Alert severity="warning">
                            Thanh toán cần đối soát. Liên hệ cửa hàng và cung
                            cấp mã đơn; không chuyển khoản thêm.
                        </Alert>
                    )}
                    <Stack direction="row" gap={2} flexWrap="wrap">
                        {order.paymentMethod === "qr" &&
                            order.paymentStatus !== "paid" && (
                                <Button
                                    component={Link}
                                    to={`/orders/${id}/payment`}
                                    variant="contained"
                                >
                                    Kiểm tra thanh toán
                                </Button>
                            )}
                        {order.status === "pending" &&
                            !["paid", "review"].includes(
                                order.paymentStatus,
                            ) && (
                                <Button
                                    color="error"
                                    variant="outlined"
                                    onClick={() => setCancelOpen(true)}
                                >
                                    Hủy đơn hàng
                                </Button>
                            )}
                    </Stack>
                </Stack>
            </Paper>
            <Stack spacing={3}>
                <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
                    <Typography variant="h2" sx={{ mb: 2 }}>Tiến trình đơn hàng</Typography>
                    {order.status === "cancelled" ? <Alert severity="warning">Đơn hàng đã bị hủy.</Alert> : <Stack spacing={0}>
                        {steps.map(([status, label], index) => {
                            const completed = currentStep >= index;
                            return <Stack key={status} direction="row" spacing={1.5} useFlexGap alignItems="flex-start" sx={{ position: "relative", pb: index < steps.length - 1 ? 3 : 0 }}>
                                {index < steps.length - 1 && <Box aria-hidden="true" sx={{ position: "absolute", left: 16, top: 34, bottom: 0, width: 2, bgcolor: currentStep > index ? "primary.main" : "divider" }} />}
                                <Box sx={{ width: 34, height: 34, flexShrink: 0, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: completed ? "primary.main" : "action.hover", color: completed ? "primary.contrastText" : "text.secondary", fontWeight: 700, position: "relative" }}>{index + 1}</Box>
                                <Typography fontWeight={completed ? 700 : 400} sx={{ pt: 0.6 }}>{label}</Typography>
                            </Stack>;
                        })}
                    </Stack>}
                </Paper>
            <OrderHistoryPanel id={id} currentStatus={order.status} />
            </Stack>
            </Box>
            <Dialog
                open={cancelOpen}
                onClose={() => {
                    if (!cancel.isPending) setCancelOpen(false);
                }}
            >
                <DialogTitle>Hủy đơn hàng?</DialogTitle>
                <DialogContent>
                    <DialogContentText>
                        Với đơn QR, hệ thống cần xác nhận kết quả từ payOS trước
                        khi hoàn kho. Trạng thái đơn sẽ hiển thị kết quả thực
                        tế.
                    </DialogContentText>
                    {cancel.isError && <ErrorState error={cancel.error} />}
                </DialogContent>
                <DialogActions>
                    <Button
                        disabled={cancel.isPending}
                        onClick={() => setCancelOpen(false)}
                    >
                        Giữ đơn
                    </Button>
                    <Button
                        color="error"
                        disabled={cancel.isPending}
                        onClick={() => cancel.mutate()}
                    >
                        Xác nhận hủy
                    </Button>
                </DialogActions>
            </Dialog>
        </Stack>
    );
}
