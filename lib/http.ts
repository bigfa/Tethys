import { applySecurityHeaders } from "@/lib/security/headers";

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
  };
};

export function jsonResponse<T>(data: T, init?: ResponseInit): Response {
  const response = Response.json(data, init);
  return applySecurityHeaders(response);
}

export function errorResponse(status: number, code: string, message: string): Response {
  const body: ApiErrorBody = {
    error: {
      code,
      message
    }
  };

  return jsonResponse(body, { status });
}
