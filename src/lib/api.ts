const API_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export async function apiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = typeof window !== "undefined" ? localStorage.getItem("hti_token") : null;
  const isFormData = options.body instanceof FormData;

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      ...(!isFormData ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    handleUnauthenticated(response.status);
    throw new ApiError(
      result?.message ?? apiErrorMessage(response.status),
      response.status,
      result,
    );
  }

  return result as T;
}

export async function apiBlobRequest(endpoint: string): Promise<{ blob: Blob; headers: Headers }> {
  const token = typeof window !== "undefined" ? localStorage.getItem("hti_token") : null;
  const response = await fetch(`${API_URL}${endpoint}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  const blob = await response.blob();
  // A JSON response is an API error, never an Excel download (even with HTTP 200).
  const isJson = /(?:application\/json|\+json)/i.test(blob.type);
  if (!response.ok || isJson) {
    handleUnauthenticated(response.status);
    let message = response.ok
      ? "The server returned an error instead of an Excel workbook."
      : apiErrorMessage(response.status);
    if (isJson) {
      try {
        const payload = JSON.parse(await blob.text()) as { message?: string; errors?: unknown };
        message = payload.message ?? message;
        throw new ApiError(message, response.status, payload);
      } catch (error) {
        if (error instanceof ApiError) throw error;
      }
    }
    throw new ApiError(message, response.status);
  }
  return { blob, headers: response.headers };
}

function handleUnauthenticated(status: number) {
  if (status !== 401 || typeof window === "undefined") return;
  localStorage.removeItem("hti_token");
  localStorage.removeItem("hti_user");
  if (window.location.pathname !== "/login") {
    window.location.assign("/login");
  }
}

function apiErrorMessage(status: number) {
  const messages: Record<number, string> = {
    400: "Please check the submitted information.",
    401: "Your session has expired. Please sign in again.",
    403: "You are not authorized to perform this action.",
    404: "The requested record was not found.",
    409: "This action conflicts with the record's current state.",
    413: "The selected file exceeds the server's upload limit.",
    422: "Some submitted rows or values could not be processed.",
    500: "The server could not complete the request.",
  };
  return messages[status] ?? "Unable to complete the request";
}
