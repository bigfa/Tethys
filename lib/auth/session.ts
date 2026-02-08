import { jwtVerify, SignJWT } from "jose";

const encoder = new TextEncoder();

export type SessionPayload = {
  userId: string;
  email: string;
  role: "user" | "admin";
  plan: "free" | "pro";
};

export const SESSION_COOKIE_NAME = "__session";

export async function createSessionToken(
  payload: SessionPayload,
  secret: string,
  expiresIn = "7d"
): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(encoder.encode(secret));
}

export async function verifySessionToken(
  token: string,
  secret: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, encoder.encode(secret));
    if (
      typeof payload.userId !== "string" ||
      typeof payload.email !== "string" ||
      (payload.role !== "user" && payload.role !== "admin") ||
      (payload.plan !== "free" && payload.plan !== "pro")
    ) {
      return null;
    }

    return {
      userId: payload.userId,
      email: payload.email,
      role: payload.role,
      plan: payload.plan
    };
  } catch {
    return null;
  }
}

export function readSessionCookie(request: Request): string | null {
  const cookie = request.headers.get("cookie");
  if (!cookie) {
    return null;
  }

  const parts = cookie.split(";").map((part) => part.trim());
  const matched = parts.find((part) => part.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!matched) {
    return null;
  }

  return decodeURIComponent(matched.substring(SESSION_COOKIE_NAME.length + 1));
}

export function withSessionCookie(response: Response, token: string): Response {
  const next = new Response(response.body, response);
  const cookie = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "Secure",
    "SameSite=Lax",
    "Max-Age=604800"
  ].join("; ");
  next.headers.append("Set-Cookie", cookie);
  return next;
}

export function clearSessionCookie(response: Response): Response {
  const next = new Response(response.body, response);
  const cookie = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "Secure",
    "SameSite=Lax",
    "Max-Age=0"
  ].join("; ");
  next.headers.append("Set-Cookie", cookie);
  return next;
}
