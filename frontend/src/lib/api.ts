import { useAuthStore } from "@/stores/authStore";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

type ApiOptions = RequestInit & {
  token?: string | null;
  _retried?: boolean;
};

async function refreshAccessToken() {
  const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
    method: "POST",
    credentials: "include",
  });

  if (!res.ok) {
    return null;
  }

  const data = await res.json().catch(() => null);
  const newToken = data?.access_token;

  if (!newToken) {
    return null;
  }

  useAuthStore.getState().setAccessToken(newToken);
  return newToken as string;
}

export async function apiFetch<T>(
  endpoint: string,
  options: ApiOptions = {},
): Promise<T> {
  const token = options.token ?? useAuthStore.getState().accessToken;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    credentials: "include",
    headers: {
      ...headers,
      ...(options.headers as Record<string, string>),
    },
  });

  const isAuthEndpoint =
    endpoint === "/auth/login" ||
    endpoint === "/auth/register" ||
    endpoint === "/auth/refresh";

  if (res.status === 401 && !isAuthEndpoint && !options._retried) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      return apiFetch<T>(endpoint, {
        ...options,
        token: newToken,
        _retried: true,
      });
    }
    useAuthStore.getState().clearAuth();
    throw new Error("Session expired. Please log in again.");
  }

  if (res.status === 204) {
    return null as T;
  }

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const message = data?.error?.message || "Something went wrong";
    throw new Error(message);
  }

  return data as T;
}
