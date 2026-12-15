import { toast } from "sonner";
import { ERROR_CODES } from "@/lib/errors/errorCodes";
import { getUserMessage } from "./error-map";

interface ApiResponsePayload<T = unknown> {
    success: boolean;
    data?: T;
    error?: {
        code: string;
        message: string;
    };
    message?: string;
}

export interface ApiClientOptions extends RequestInit {
    silent?: boolean;
}

export async function apiClient<T>(
    url: string,
    options: ApiClientOptions = {}
): Promise<T | null> {
    const { silent = false, headers, ...fetchOptions } = options;

    try {
        const res = await fetch(url, {
            headers: {
                "Content-Type": "application/json",
                ...headers,
            },
            ...fetchOptions,
        });

        let json: ApiResponsePayload<T> | null = null;
        try {
            json = (await res.json()) as ApiResponsePayload<T>;
        } catch {
            if (!silent) {
                toast.error(
                    res.status >= 500
                        ? getUserMessage(ERROR_CODES.INTERNAL_SERVER_ERROR)
                        : "Invalid server response."
                );
            }
            return null;
        }

        if (!res.ok || !json.success) {
            if (!silent) {
                const code = json.error?.code || ERROR_CODES.INTERNAL_SERVER_ERROR;
                const message =
                    res.status >= 500
                        ? getUserMessage(code)
                        : json.error?.message || getUserMessage(code);
                toast.error(message);
            }
            return null;
        }

        if (
            !silent &&
            json.message &&
            fetchOptions.method &&
            fetchOptions.method.toUpperCase() !== "GET"
        ) {
            toast.success(json.message);
        }

        return (json.data ?? null) as T;
    } catch {
        if (!silent) {
            toast.error("Failed to connect to the server.");
        }
        return null;
    }
}
