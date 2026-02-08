import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchRemoteImageFromUrl } from "@/lib/input/url-ingest";

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json"
    }
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("url ingest SSRF protections", () => {
  it("rejects private localhost URLs", async () => {
    const result = await fetchRemoteImageFromUrl("http://127.0.0.1/secret.png");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("PRIVATE_ADDRESS");
    }
  });

  it("rejects redirects to private addresses", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;

      if (url.startsWith("https://cloudflare-dns.com/dns-query")) {
        return jsonResponse({
          Answer: [{ data: "93.184.216.34" }]
        });
      }

      if (url === "https://example.com/image.jpg") {
        return new Response(null, {
          status: 302,
          headers: {
            location: "http://127.0.0.1/private.png"
          }
        });
      }

      return new Response(null, {
        status: 404
      });
    });

    const result = await fetchRemoteImageFromUrl("https://example.com/image.jpg");

    expect(fetchMock).toHaveBeenCalled();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("PRIVATE_ADDRESS");
    }
  });

  it("enforces redirect hop limit", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;

      if (url.startsWith("https://cloudflare-dns.com/dns-query")) {
        return jsonResponse({
          Answer: [{ data: "93.184.216.34" }]
        });
      }

      if (url === "https://example.com/1") {
        return new Response(null, { status: 302, headers: { location: "/2" } });
      }
      if (url === "https://example.com/2") {
        return new Response(null, { status: 302, headers: { location: "/3" } });
      }
      if (url === "https://example.com/3") {
        return new Response(null, { status: 302, headers: { location: "/4" } });
      }
      if (url === "https://example.com/4") {
        return new Response(null, { status: 302, headers: { location: "/5" } });
      }

      return new Response(null, { status: 404 });
    });

    const result = await fetchRemoteImageFromUrl("https://example.com/1");

    expect(fetchMock).toHaveBeenCalled();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("TOO_MANY_REDIRECTS");
    }
  });

  it("accepts a public image URL with supported content type and size", async () => {
    const bytes = new Uint8Array([1, 2, 3, 4]);

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;

      if (url.startsWith("https://cloudflare-dns.com/dns-query")) {
        return jsonResponse({
          Answer: [{ data: "93.184.216.34" }]
        });
      }

      if (url === "https://example.com/photo.jpg") {
        return new Response(bytes, {
          status: 200,
          headers: {
            "content-type": "image/jpeg",
            "content-length": String(bytes.byteLength)
          }
        });
      }

      return new Response(null, { status: 404 });
    });

    const result = await fetchRemoteImageFromUrl("https://example.com/photo.jpg");

    expect(fetchMock).toHaveBeenCalled();
    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.mime).toBe("image/jpeg");
      expect(result.bytes.byteLength).toBe(4);
      expect(result.fileName).toBe("photo.jpg");
    }
  });
});
