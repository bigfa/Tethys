import { afterEach, describe, expect, it, vi } from "vitest";

import { GET as proxyGet } from "@/app/api/images/proxy/route";
import * as urlIngest from "@/lib/input/url-ingest";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("images proxy endpoint", () => {
  it("returns proxied image bytes for valid payload", async () => {
    vi.spyOn(urlIngest, "fetchRemoteImageFromUrl").mockResolvedValue({
      ok: true,
      bytes: new Uint8Array([7, 8, 9]).buffer,
      mime: "image/png",
      sourceUrl: "https://example.com/image.png",
      fileName: "image.png"
    });

    const response = await proxyGet(
      new Request("http://localhost:3000/api/images/proxy?url=https%3A%2F%2Fexample.com%2Fimage.png")
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");

    const body = new Uint8Array(await response.arrayBuffer());
    expect(Array.from(body)).toEqual([7, 8, 9]);
  });

  it("maps ingest failures to API error response", async () => {
    vi.spyOn(urlIngest, "fetchRemoteImageFromUrl").mockResolvedValue({
      ok: false,
      code: "PRIVATE_ADDRESS",
      status: 400,
      message: "Private or local network URLs are not allowed."
    });

    const response = await proxyGet(
      new Request("http://localhost:3000/api/images/proxy?url=http%3A%2F%2F127.0.0.1%2Fa.png")
    );

    expect(response.status).toBe(400);

    const payload = (await response.json()) as {
      error: {
        code: string;
        message: string;
      };
    };

    expect(payload.error.code).toBe("PRIVATE_ADDRESS");
  });
});
