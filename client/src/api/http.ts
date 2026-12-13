import type { ApiErrorBody, ValidationDetails } from "@/types/order";

// Proxied to Express in dev (vite.config.ts); override via VITE_API_BASE_URL in production.
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "/api";

const UNREACHABLE_MESSAGE =
  "Can't reach the order server. Check that the backend is running.";

/** True when the request failed before reaching Express (network failure or proxy gateway error). */
export function isUnreachable(err: unknown): boolean {
  return (
    err instanceof ApiError &&
    (err.status === 0 || err.message === UNREACHABLE_MESSAGE)
  );
}

/** Normalized API error carrying HTTP status (0 for network failures) and 400 field validation details. */
export class ApiError extends Error {
  readonly status: number;
  readonly details: ValidationDetails;

  constructor(
    message: string,
    status: number,
    details: ValidationDetails = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  query?: Record<string, string | undefined>;
}

/** Sends a typed JSON request to the API and throws ApiError on network or 4xx/5xx failures. */
export async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = "GET", body, query } = options;

  let response: Response;
  try {
    response = await fetch(BASE_URL + path + buildQuery(query), {
      method,
      headers: {
        Accept: "application/json",
        ...(body !== undefined && { "Content-Type": "application/json" }),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(UNREACHABLE_MESSAGE, 0);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    if (isApiErrorBody(data)) {
      throw new ApiError(
        data.error.message,
        response.status,
        data.error.details,
      );
    }
    // Vite dev proxy and reverse proxies return 502-504 without our JSON shape when Express is offline.
    if ([502, 503, 504].includes(response.status)) {
      throw new ApiError(UNREACHABLE_MESSAGE, response.status);
    }
    throw new ApiError(
      `Request failed with status ${response.status}`,
      response.status,
    );
  }

  return data as T;
}

function buildQuery(query?: Record<string, string | undefined>): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, value);
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof (value as ApiErrorBody).error?.message === "string"
  );
}
