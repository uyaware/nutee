import type { AuthService } from "@/modules/auth/model/contracts";
import type { Portal } from "@/modules/auth/model/types";
import type { VerificationState } from "@/modules/auth/model/types";
import { requestEmailVerification } from "@/modules/auth/model/verificationEvents";
import { mapApiUser, type ApiUser } from "@/modules/auth/model/api";
import { belongsToPortal } from "@/modules/auth/model/permissions";
import { ServiceError } from "@/shared/lib/errors";
import type { ApiClient } from "@/shared/api/apiClient";
import {
    identifyTrackingUser,
    resetTrackingOnLogout,
} from "@/shared/analytics/posthog";

interface AuthResponse {
    user: ApiUser | null;
    verificationRequired?: boolean;
    verification?: VerificationState;
}

/** Gọi API xác thực; backend quản lý phiên bằng cookie HttpOnly. */
export function createApiAuth(options: { api: ApiClient }): AuthService {
    const { api } = options;
    let generation = 0;
    let current: Promise<ApiUser> | undefined;

    function syncTracking(userId?: string) {
        try {
            if (userId) identifyTrackingUser(userId);
            else resetTrackingOnLogout();
        } catch {
            // Analytics must not turn a successful authentication action into an error.
        }
    }

    function clear() {
        generation++;
        current = undefined;
    }
    async function establish(response: AuthResponse, portal: Portal) {
        api.invalidateCsrf();
        clear();
        if (response.verificationRequired) {
            requestEmailVerification();
            throw new ServiceError(
                "EMAIL_NOT_VERIFIED",
                response.verification?.message ??
                    "Vui lòng xác thực email để tiếp tục.",
            );
        }
        if (!response.user)
            throw new ServiceError(
                "SERVER",
                "Phản hồi đăng nhập không hợp lệ.",
            );
        const user = mapApiUser(response.user);
        if (user.role === "customer" && !user.emailVerified) {
            requestEmailVerification();
            throw new ServiceError(
                "EMAIL_NOT_VERIFIED",
                "Vui lòng xác thực email để tiếp tục.",
            );
        }
        if (!belongsToPortal(user.role, portal)) {
            await api.request("/auth/logout", {
                method: "POST",
                authenticated: false,
            });
            api.invalidateCsrf();
            syncTracking();
            throw new ServiceError(
                "FORBIDDEN",
                "Tài khoản không có quyền truy cập khu vực này.",
            );
        }
        syncTracking(user.id);
        return user;
    }
    function me() {
        if (!current) {
            const pending = api.request<ApiUser>("/auth/me").finally(() => {
                if (current === pending) current = undefined;
            });
            current = pending;
        }
        return current;
    }
    return {
        clearSession: clear,
        verification: () =>
            api.request<VerificationState>("/auth/verification", {
                authenticated: false,
            }),
        resendVerification: () =>
            api.request<VerificationState>("/auth/verification/resend", {
                method: "POST",
                authenticated: false,
            }),
        async verifyEmail(otp) {
            const response = await api.request<AuthResponse>(
                "/auth/verification/confirm",
                {
                    method: "POST",
                    body: { otp },
                    authenticated: false,
                },
            );
            api.invalidateCsrf();
            clear();
            if (!response.user)
                throw new ServiceError(
                    "SERVER",
                    "Phản hồi xác thực không hợp lệ.",
                );
            return mapApiUser(response.user);
        },
        async register(email, password) {
            generation++;
            return establish(
                await api.request<AuthResponse>("/auth/register", {
                    method: "POST",
                    body: { email, password },
                    authenticated: false,
                }),
                "customer",
            );
        },
        async login(portal, email, password) {
            generation++;
            return establish(
                await api.request<AuthResponse>("/auth/login", {
                    method: "POST",
                    body: { identifier: email, password },
                    authenticated: false,
                }),
                portal,
            );
        },
        async currentUser(portal) {
            const observed = generation;
            try {
                const user = mapApiUser(await me());
                if (observed !== generation) return null;
                if (user.role === "customer" && !user.emailVerified) {
                    requestEmailVerification();
                    return null;
                }
                if (!belongsToPortal(user.role, portal)) {
                    return null;
                }
                syncTracking(user.id);
                return observed === generation ? user : null;
            } catch (error) {
                if (
                    error instanceof ServiceError &&
                    [
                        "UNAUTHORIZED",
                        "FORBIDDEN",
                        "EMAIL_NOT_VERIFIED",
                    ].includes(error.code)
                ) {
                    return null;
                }
                throw error;
            }
        },
        async logout() {
            await api.request("/auth/logout", {
                method: "POST",
                authenticated: false,
            });
            api.invalidateCsrf();
            clear();
            syncTracking();
        },
        googleNonce: () =>
            api.request<{ nonce: string }>("/auth/social/google/nonce", {
                authenticated: false,
            }),
        async google(credential) {
            generation++;
            return establish(
                await api.request<AuthResponse>("/auth/social/google", {
                    method: "POST",
                    body: { credential },
                    authenticated: false,
                }),
                "customer",
            );
        },
        async linkGoogle(credential) {
            const user = await api.request<ApiUser>(
                "/auth/social/google/link",
                {
                    method: "POST",
                    body: { credential },
                },
            );
            clear();
            return mapApiUser(user);
        },
        forgotPassword: (email) =>
            api.request<{ message: string }>("/auth/forgot-password", {
                method: "POST",
                body: { email },
                authenticated: false,
            }),
        resetPassword: async (email, otp, password) => {
            await api.request<void>("/auth/reset-password", {
                method: "POST",
                body: { email, otp, password },
                authenticated: false,
            });
        },
    };
}
