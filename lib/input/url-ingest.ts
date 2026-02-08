import { MAX_IMAGE_BYTES, SUPPORTED_MIME_TYPES } from "@/lib/images/process-image";

type UrlValidationResult =
  | {
      ok: true;
      url: string;
    }
  | {
      ok: false;
      reason: "invalid_url" | "unsupported_protocol" | "private_address";
    };

type UrlValidationFailureReason = Extract<UrlValidationResult, { ok: false }>["reason"];

export type UrlImageIngestFailure = {
  ok: false;
  code:
    | "INVALID_URL"
    | "UNSUPPORTED_PROTOCOL"
    | "PRIVATE_ADDRESS"
    | "FETCH_FAILED"
    | "REMOTE_NOT_FOUND"
    | "UNSUPPORTED_IMAGE"
    | "PAYLOAD_TOO_LARGE"
    | "INVALID_IMAGE";
  status: number;
  message: string;
};

export type UrlImageIngestSuccess = {
  ok: true;
  file: File;
  sourceUrl: string;
};

function isPrivateIpv4(hostname: string): boolean {
  const octets = hostname.split(".").map((part) => Number(part));
  if (octets.length !== 4 || octets.some((octet) => Number.isNaN(octet))) {
    return false;
  }

  if (octets[0] === 10) {
    return true;
  }
  if (octets[0] === 127) {
    return true;
  }
  if (octets[0] === 169 && octets[1] === 254) {
    return true;
  }
  if (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) {
    return true;
  }
  if (octets[0] === 192 && octets[1] === 168) {
    return true;
  }

  return false;
}

function validateImageUrl(rawValue: string): UrlValidationResult {
  const value = rawValue.trim();
  if (!value) {
    return {
      ok: false,
      reason: "invalid_url"
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return {
      ok: false,
      reason: "invalid_url"
    };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      ok: false,
      reason: "unsupported_protocol"
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === "localhost" ||
    hostname === "::1" ||
    hostname.endsWith(".local") ||
    isPrivateIpv4(hostname)
  ) {
    return {
      ok: false,
      reason: "private_address"
    };
  }

  return {
    ok: true,
    url: parsed.toString()
  };
}

function extensionFromMime(mime: string): string {
  if (mime === "image/png") {
    return "png";
  }

  if (mime === "image/webp") {
    return "webp";
  }

  return "jpg";
}

function safeFileNameFromUrl(url: URL, mime: string): string {
  const raw = url.pathname.split("/").pop() ?? "remote-image";
  const clean = raw.trim() || "remote-image";

  if (clean.includes(".")) {
    return clean;
  }

  return `${clean}.${extensionFromMime(mime)}`;
}

function toFailure(reason: UrlValidationFailureReason): UrlImageIngestFailure {
  if (reason === "unsupported_protocol") {
    return {
      ok: false,
      code: "UNSUPPORTED_PROTOCOL",
      status: 400,
      message: "Only HTTP and HTTPS image URLs are supported."
    };
  }

  if (reason === "private_address") {
    return {
      ok: false,
      code: "PRIVATE_ADDRESS",
      status: 400,
      message: "Private or local network URLs are not allowed."
    };
  }

  return {
    ok: false,
    code: "INVALID_URL",
    status: 400,
    message: "Invalid image URL."
  };
}

export function normalizeImageUrlInput(rawValue: string): string | null {
  const result = validateImageUrl(rawValue);
  if (!result.ok) {
    return null;
  }

  return result.url;
}

export async function fetchImageFileFromUrl(
  rawValue: string
): Promise<UrlImageIngestSuccess | UrlImageIngestFailure> {
  const validation = validateImageUrl(rawValue);
  if (!validation.ok) {
    return toFailure(validation.reason);
  }

  const sourceUrl = validation.url;
  let response: Response;
  try {
    response = await fetch(sourceUrl, {
      method: "GET",
      redirect: "follow"
    });
  } catch {
    return {
      ok: false,
      code: "FETCH_FAILED",
      status: 400,
      message: "Could not fetch image from URL."
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      code: "REMOTE_NOT_FOUND",
      status: 400,
      message: "Image URL did not return a valid response."
    };
  }

  const contentType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
  if (!SUPPORTED_MIME_TYPES.has(contentType)) {
    return {
      ok: false,
      code: "UNSUPPORTED_IMAGE",
      status: 400,
      message: "URL must point to a JPEG, PNG, or WebP image."
    };
  }

  const contentLength = Number(response.headers.get("content-length") ?? "0");
  if (contentLength > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      code: "PAYLOAD_TOO_LARGE",
      status: 413,
      message: "Image must be 10 MB or smaller."
    };
  }

  const buffer = await response.arrayBuffer();
  if (!buffer.byteLength) {
    return {
      ok: false,
      code: "INVALID_IMAGE",
      status: 400,
      message: "Image payload is empty."
    };
  }

  if (buffer.byteLength > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      code: "PAYLOAD_TOO_LARGE",
      status: 413,
      message: "Image must be 10 MB or smaller."
    };
  }

  const parsedUrl = new URL(sourceUrl);
  const file = new File([buffer], safeFileNameFromUrl(parsedUrl, contentType), {
    type: contentType
  });

  return {
    ok: true,
    file,
    sourceUrl
  };
}
