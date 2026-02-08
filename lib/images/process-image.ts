export const SUPPORTED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export type ProcessedImage = {
  output: Uint8Array;
  mime: "image/png";
};

export function validateInputImage(file: File) {
  if (!SUPPORTED_MIME_TYPES.has(file.type)) {
    return {
      ok: false as const,
      reason: "unsupported_mime"
    };
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return {
      ok: false as const,
      reason: "payload_too_large"
    };
  }

  return {
    ok: true as const
  };
}

export async function processImage(file: File): Promise<ProcessedImage> {
  const buffer = new Uint8Array(await file.arrayBuffer());

  // Placeholder: keep output deterministic while we wire Cloudflare Images binding.
  return {
    output: buffer,
    mime: "image/png"
  };
}
