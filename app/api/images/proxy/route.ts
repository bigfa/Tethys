export const runtime = "edge";

import { errorResponse } from "@/lib/http";
import { fetchRemoteImageFromUrl } from "@/lib/input/url-ingest";
import { applySecurityHeaders } from "@/lib/security/headers";

function sanitizeFileName(name: string): string {
  const trimmed = name.trim();
  const safe = trimmed.replace(/[^a-zA-Z0-9._-]/g, "_");
  return safe || "remote-image";
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const targetUrl = requestUrl.searchParams.get("url") ?? "";

  const payload = await fetchRemoteImageFromUrl(targetUrl);
  if (!payload.ok) {
    return errorResponse(payload.status, payload.code, payload.message);
  }

  const headers = new Headers();
  headers.set("Content-Type", payload.mime);
  headers.set("Cache-Control", "no-store");
  headers.set("Content-Disposition", `inline; filename="${sanitizeFileName(payload.fileName)}"`);

  return applySecurityHeaders(
    new Response(payload.bytes, {
      status: 200,
      headers
    })
  );
}
