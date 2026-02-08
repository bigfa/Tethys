import { getCloudflareEnvBindings } from "@/lib/cloudflare";
import { logger } from "@/lib/observability/logger";

export const SUPPORTED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export type ProcessedImage = {
  output: Uint8Array;
  mime: "image/png";
};

type ProcessImageOptions = {
  allowPassthroughFallback?: boolean;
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

async function processWithServiceBinding(file: File): Promise<ProcessedImage | null> {
  const env = getCloudflareEnvBindings();
  if (!env.IMAGE_PROCESSOR) {
    return null;
  }

  try {
    const response = await env.IMAGE_PROCESSOR.fetch("https://image-processor.internal/process", {
      method: "POST",
      headers: {
        "Content-Type": file.type
      },
      body: new Uint8Array(await file.arrayBuffer())
    });

    if (!response.ok) {
      logger.warn("image_processor_service_failed", {
        status: response.status
      });
      return null;
    }

    return {
      output: new Uint8Array(await response.arrayBuffer()),
      mime: "image/png"
    };
  } catch (error) {
    logger.warn("image_processor_service_error", {
      message: error instanceof Error ? error.message : "unknown"
    });
    return null;
  }
}

async function processWithImagesBinding(file: File): Promise<ProcessedImage | null> {
  const env = getCloudflareEnvBindings();
  if (!env.IMAGES) {
    return null;
  }

  try {
    const transformed = await env.IMAGES.input(await file.arrayBuffer())
      .transform({
        segment: "foreground"
      })
      .output({
        format: "image/png"
      });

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

export async function processImage(
  file: File,
  options?: ProcessImageOptions
): Promise<ProcessedImage> {
  const serviceProcessed = await processWithServiceBinding(file);
  if (serviceProcessed) {
    return serviceProcessed;
  }

  const processed = await processWithImagesBinding(file);
  if (processed) {
    return processed;
  }

  if (options?.allowPassthroughFallback === false) {
    throw new Error("No available background removal backend.");
  }

  const buffer = new Uint8Array(await file.arrayBuffer());

  // Local fallback for environments without Cloudflare bindings.
  return {
    output: buffer,
    mime: "image/png"
  };
}
