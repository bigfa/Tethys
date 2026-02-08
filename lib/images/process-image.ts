import { getCloudflareEnvBindings } from "@/lib/cloudflare";
import { logger } from "@/lib/observability/logger";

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

async function processWithImagesBinding(file: File): Promise<ProcessedImage | null> {
  const env = getCloudflareEnvBindings();
  if (!env.IMAGES) {
    return null;
  }

  try {
    const transformed = await env.IMAGES.input(await file.arrayBuffer())
      .transform({
        format: "png",
        // Cloudflare images foreground segmentation option.
        segment: "foreground"
      })
      .output();

    const response = transformed.response();
    const output = new Uint8Array(await response.arrayBuffer());

    return {
      output,
      mime: "image/png"
    };
  } catch (error) {
    logger.warn("cloudflare_images_transform_failed", {
      message: error instanceof Error ? error.message : "unknown"
    });
    return null;
  }
}

export async function processImage(file: File): Promise<ProcessedImage> {
  const processed = await processWithImagesBinding(file);
  if (processed) {
    return processed;
  }

  const buffer = new Uint8Array(await file.arrayBuffer());

  // Local fallback for environments without Cloudflare bindings.
  return {
    output: buffer,
    mime: "image/png"
  };
}
