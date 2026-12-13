// request() is tested with a fake fetch, so no server is needed.
// vi.stubGlobal swaps the real fetch for a mock; the config puts it back
// after each test (unstubGlobals).
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ApiError, isUnreachable, request } from "@/api/http";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

/** A fake JSON response, like Express's res.status(...).json(...). */
function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Run a request that should fail and return the error it threw. */
async function captureError(promise: Promise<unknown>): Promise<ApiError> {
  const err = await promise.catch((e: unknown) => e);
  expect(err).toBeInstanceOf(ApiError);
  return err as ApiError;
}

describe("request()", () => {
  test("GET returns parsed JSON and adds only the query values that are set", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, [{ id: 1 }]));

    const data = await request("/orders", {
      query: { status: "In Progress", other: undefined },
    });

    expect(data).toEqual([{ id: 1 }]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/orders?status=In+Progress");
    expect(init?.method).toBe("GET");
  });

  test("POST sends the body as JSON with a Content-Type header", async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, { id: 6 }));

    await request("/orders", { method: "POST", body: { productName: "Gear" } });

    const [, init] = fetchMock.mock.calls[0];
    expect(init?.body).toBe('{"productName":"Gear"}');
    expect(init?.headers).toMatchObject({ "Content-Type": "application/json" });
  });

  test("a 204 No Content response resolves with undefined", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(
      request("/orders/1", { method: "DELETE" }),
    ).resolves.toBeUndefined();
  });

  test("a 400 becomes an ApiError carrying the per-field details", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(400, {
        error: {
          message: "Validation failed",
          details: { quantity: "must be a positive whole number" },
        },
      }),
    );

    const err = await captureError(
      request("/orders", { method: "POST", body: {} }),
    );

    expect(err.status).toBe(400);
    expect(err.message).toBe("Validation failed");
    expect(err.details).toEqual({
      quantity: "must be a positive whole number",
    });
    expect(isUnreachable(err)).toBe(false);
  });

  test("a plain-text 502 from the dev proxy means the server is unreachable", async () => {
    fetchMock.mockResolvedValue(new Response("Bad Gateway", { status: 502 }));

    const err = await captureError(request("/orders"));

    expect(err.status).toBe(502);
    expect(err.message).toMatch(/can't reach the order server/i);
    expect(isUnreachable(err)).toBe(true);
  });

  test("a network failure becomes an ApiError with status 0", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    const err = await captureError(request("/orders"));

    expect(err.status).toBe(0);
    expect(isUnreachable(err)).toBe(true);
  });
});
