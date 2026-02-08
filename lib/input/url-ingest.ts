import { MAX_IMAGE_BYTES, SUPPORTED_MIME_TYPES } from "@/lib/images/process-image";

type UrlValidationResult =
  | {
      ok: true;
      url: string;
    }
  | {
      ok: false;
      reason:
        | "invalid_url"
        | "unsupported_protocol"
        | "private_address"
        | "dns_lookup_failed";
    };

type UrlValidationFailureReason = Extract<UrlValidationResult, { ok: false }>["reason"];

export type UrlImageIngestFailure = {
  ok: false;
  code:
    | "INVALID_URL"
    | "UNSUPPORTED_PROTOCOL"
    | "PRIVATE_ADDRESS"
    | "DNS_LOOKUP_FAILED"
    | "FETCH_FAILED"
    | "REMOTE_NOT_FOUND"
    | "TOO_MANY_REDIRECTS"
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

export type UrlImagePayloadSuccess = {
  ok: true;
  bytes: ArrayBuffer;
  mime: string;
  sourceUrl: string;
  fileName: string;
};

const MAX_REDIRECT_HOPS = 3;

function isRedirectStatus(status: number) {
  return status === 301 || status === 302 || status === 303 || status === 307 || status === 308;
}

function isValidIpv4Part(part: string) {
  if (!/^\d+$/.test(part)) {
    return false;
  }

  const value = Number(part);
  return value >= 0 && value <= 255;
}

function isIpv4Address(hostname: string): boolean {
  const parts = hostname.split(".");
  if (parts.length !== 4) {
    return false;
  }

  return parts.every(isValidIpv4Part);
}

function parseIpv4(hostname: string): number[] | null {
  if (!isIpv4Address(hostname)) {
    return null;
  }

  return hostname.split(".").map((part) => Number(part));
}

function isPrivateIpv4(hostname: string): boolean {
  const octets = parseIpv4(hostname);
  if (!octets) {
    return false;
  }

  if (octets[0] === 0) {
    return true;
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

  if (octets[0] === 100 && octets[1] >= 64 && octets[1] <= 127) {
    return true;
  }

  if (octets[0] === 198 && (octets[1] === 18 || octets[1] === 19)) {
    return true;
  }

  return false;
}

function expandIpv6(address: string): string[] | null {
  const value = address.toLowerCase().split("%")[0];
  const trimmed = value.startsWith("[") && value.endsWith("]") ? value.slice(1, -1) : value;

  if (!trimmed.includes(":")) {
    return null;
  }

  const hasIpv4Tail = trimmed.includes(".");
  let working = trimmed;

  if (hasIpv4Tail) {
    const lastColon = working.lastIndexOf(":");
    if (lastColon < 0) {
      return null;
    }

    const ipv4Part = working.slice(lastColon + 1);
    const octets = parseIpv4(ipv4Part);
    if (!octets) {
      return null;
    }

    const high = (octets[0] << 8) + octets[1];
    const low = (octets[2] << 8) + octets[3];
    working = `${working.slice(0, lastColon)}:${high.toString(16)}:${low.toString(16)}`;
  }

  const chunks = working.split("::");
  if (chunks.length > 2) {
    return null;
  }

  const left = chunks[0] ? chunks[0].split(":") : [];
  const right = chunks.length === 2 && chunks[1] ? chunks[1].split(":") : [];

  const isHextet = (valueToCheck: string) => /^[0-9a-f]{1,4}$/.test(valueToCheck);
  if (!left.every(isHextet) || !right.every(isHextet)) {
    return null;
  }

  const missing = 8 - (left.length + right.length);
  if (chunks.length === 1 && missing !== 0) {
    return null;
  }

  if (missing < 0) {
    return null;
  }

  return [...left, ...Array.from({ length: missing }, () => "0"), ...right];
}

function isPrivateIpv6(hostname: string): boolean {
  const hextets = expandIpv6(hostname);
  if (!hextets) {
    return false;
  }

  const first = Number.parseInt(hextets[0], 16);

  const isLoopback = hextets.slice(0, 7).every((segment) => Number.parseInt(segment, 16) === 0) &&
    Number.parseInt(hextets[7], 16) === 1;
  if (isLoopback) {
    return true;
  }

  const isUnspecified = hextets.every((segment) => Number.parseInt(segment, 16) === 0);
  if (isUnspecified) {
    return true;
  }

  if ((first & 0xfe00) === 0xfc00) {
    return true;
  }

  if ((first & 0xffc0) === 0xfe80) {
    return true;
  }

  if ((first & 0xff00) === 0xff00) {
    return true;
  }

  const isMappedIpv4 =
    hextets.slice(0, 5).every((segment) => Number.parseInt(segment, 16) === 0) &&
    Number.parseInt(hextets[5], 16) === 0xffff;
  if (isMappedIpv4) {
    const high = Number.parseInt(hextets[6], 16);
    const low = Number.parseInt(hextets[7], 16);
    const mapped = `${(high >> 8) & 0xff}.${high & 0xff}.${(low >> 8) & 0xff}.${low & 0xff}`;
    return isPrivateIpv4(mapped);
  }

  return false;
}

function isPrivateIpAddress(hostname: string): boolean {
  if (isPrivateIpv4(hostname)) {
    return true;
  }

  if (isPrivateIpv6(hostname)) {
    return true;
  }

  return false;
}

async function queryDns(hostname: string, type: "A" | "AAAA"): Promise<string[]> {
  const endpoint = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(hostname)}&type=${type}`;

  try {
    const response = await fetch(endpoint, {
      method: "GET",
      headers: {
        accept: "application/dns-json"
      },
      redirect: "error"
    });

    if (!response.ok) {
      return [];
    }

    const data = (await response.json()) as {
      Answer?: Array<{ data?: string }>;
    };

    return (data.Answer ?? [])
      .map((answer) => answer.data ?? "")
      .filter((candidate) => (type === "A" ? isIpv4Address(candidate) : Boolean(expandIpv6(candidate))));
  } catch {
    return [];
  }
}

async function resolveHostnameAddresses(hostname: string): Promise<string[] | null> {
  if (isIpv4Address(hostname) || expandIpv6(hostname)) {
    return [hostname];
  }

  const [ipv4, ipv6] = await Promise.all([queryDns(hostname, "A"), queryDns(hostname, "AAAA")]);
  const merged = Array.from(new Set([...ipv4, ...ipv6]));
  return merged.length ? merged : null;
}

async function validateResolvedDestination(url: URL): Promise<UrlValidationResult> {
  const hostname = url.hostname.toLowerCase();

  if (hostname === "localhost" || hostname.endsWith(".local") || hostname === "::1") {
    return {
      ok: false,
      reason: "private_address"
    };
  }

  const resolved = await resolveHostnameAddresses(hostname);
  if (!resolved) {
    return {
      ok: false,
      reason: "dns_lookup_failed"
    };
  }

  for (const candidate of resolved) {
    if (isPrivateIpAddress(candidate)) {
      return {
        ok: false,
        reason: "private_address"
      };
    }
  }

  return {
    ok: true,
    url: url.toString()
  };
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

  if (isPrivateIpAddress(parsed.hostname.toLowerCase())) {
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

  if (reason === "dns_lookup_failed") {
    return {
      ok: false,
      code: "DNS_LOOKUP_FAILED",
      status: 400,
      message: "Could not resolve URL host."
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

export async function fetchRemoteImageFromUrl(
  rawValue: string
): Promise<UrlImagePayloadSuccess | UrlImageIngestFailure> {
  const validation = validateImageUrl(rawValue);
  if (!validation.ok) {
    return toFailure(validation.reason);
  }

  let current = validation.url;

  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop += 1) {
    const parsedCurrent = new URL(current);
    const resolved = await validateResolvedDestination(parsedCurrent);
    if (!resolved.ok) {
      return toFailure(resolved.reason);
    }

    let response: Response;
    try {
      response = await fetch(parsedCurrent.toString(), {
        method: "GET",
        redirect: "manual"
      });
    } catch {
      return {
        ok: false,
        code: "FETCH_FAILED",
        status: 400,
        message: "Could not fetch image from URL."
      };
    }

    if (isRedirectStatus(response.status)) {
      if (hop >= MAX_REDIRECT_HOPS) {
        return {
          ok: false,
          code: "TOO_MANY_REDIRECTS",
          status: 400,
          message: "URL has too many redirects."
        };
      }

      const location = response.headers.get("location");
      if (!location) {
        return {
          ok: false,
          code: "REMOTE_NOT_FOUND",
          status: 400,
          message: "Image URL did not return a valid response."
        };
      }

      const nextUrl = new URL(location, parsedCurrent).toString();
      const nextValidation = validateImageUrl(nextUrl);
      if (!nextValidation.ok) {
        return toFailure(nextValidation.reason);
      }

      current = nextValidation.url;
      continue;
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

    const parsedUrl = new URL(current);

    return {
      ok: true,
      bytes: buffer,
      mime: contentType,
      sourceUrl: parsedUrl.toString(),
      fileName: safeFileNameFromUrl(parsedUrl, contentType)
    };
  }

  return {
    ok: false,
    code: "TOO_MANY_REDIRECTS",
    status: 400,
    message: "URL has too many redirects."
  };
}

export async function fetchImageFileFromUrl(
  rawValue: string
): Promise<UrlImageIngestSuccess | UrlImageIngestFailure> {
  const payload = await fetchRemoteImageFromUrl(rawValue);
  if (!payload.ok) {
    return payload;
  }

  const file = new File([payload.bytes], payload.fileName, {
    type: payload.mime
  });

  return {
    ok: true,
    file,
    sourceUrl: payload.sourceUrl
  };
}
