type ImageBinding = {
  input: (value: ArrayBuffer | ArrayBufferView | ReadableStream) => {
    transform: (options: Record<string, unknown>) => {
      output: (options: { format: string; quality?: number }) => Promise<{
        response: () => Response;
      }>;
    };
  };
};

type Env = {
  IMAGES: ImageBinding;
};

const SUPPORTED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function jsonError(status: number, code: string, message: string): Response {
  return new Response(
    JSON.stringify({
      error: {
        code,
        message
      }
    }),
    {
      status,
      headers: {
        "Content-Type": "application/json"
      }
    }
  );
}

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== "POST") {
      return jsonError(405, "METHOD_NOT_ALLOWED", "Only POST is supported.");
    }

    const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";

    if (!SUPPORTED_MIME_TYPES.has(contentType)) {
      return jsonError(400, "UNSUPPORTED_IMAGE", "Only JPEG, PNG, and WebP are supported.");
    }

    const input = await request.arrayBuffer();

    if (!input.byteLength) {
      return jsonError(400, "INVALID_IMAGE", "Image payload is empty.");
    }

    if (input.byteLength > MAX_IMAGE_BYTES) {
      return jsonError(413, "PAYLOAD_TOO_LARGE", "Image must be 10 MB or smaller.");
    }

    try {
      const transformed = await env.IMAGES.input(input)
        .transform({
          segment: "foreground"
        })
        .output({
          format: "image/png"
        });

      return transformed.response();
    } catch (error) {
      console.error("background_removal_failed", {
        message: error instanceof Error ? error.message : "unknown"
      });
      return jsonError(502, "PROCESSING_FAILED", "Background removal failed.");
    }
  }
};

export default worker;
