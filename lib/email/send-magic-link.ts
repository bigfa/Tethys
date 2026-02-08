import { getEnv } from "@/lib/env";
import { logger } from "@/lib/observability/logger";

type SendMagicLinkEmailInput = {
  toEmail: string;
  magicLink: string;
  expiryMinutes: number;
};

export type MagicLinkDeliveryResult =
  | {
      status: "sent";
      providerMessageId: string | null;
    }
  | {
      status: "skipped";
      reason: "missing_api_key";
    }
  | {
      status: "failed";
      reason: string;
      statusCode?: number;
    };

function buildMagicLinkEmail({
  magicLink,
  expiryMinutes
}: Pick<SendMagicLinkEmailInput, "magicLink" | "expiryMinutes">) {
  const subject = "Your sign-in link";
  const text =
    `Use this link to sign in:\n\n${magicLink}\n\n` +
    `This link expires in ${expiryMinutes} minutes.`;

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;line-height:1.5;color:#111827;">
      <h2 style="margin:0 0 16px;">Sign in to your account</h2>
      <p style="margin:0 0 16px;">Click the button below to continue.</p>
      <p style="margin:0 0 20px;">
        <a href="${magicLink}" style="display:inline-block;padding:10px 16px;background:#111827;color:#ffffff;text-decoration:none;border-radius:8px;">
          Sign in
        </a>
      </p>
      <p style="margin:0 0 8px;">Or paste this link into your browser:</p>
      <p style="margin:0 0 16px;word-break:break-all;">
        <a href="${magicLink}">${magicLink}</a>
      </p>
      <p style="margin:0;color:#6b7280;">This link expires in ${expiryMinutes} minutes.</p>
    </div>
  `.trim();

  return {
    subject,
    text,
    html
  };
}

export async function sendMagicLinkEmail(
  input: SendMagicLinkEmailInput
): Promise<MagicLinkDeliveryResult> {
  const env = getEnv();
  if (!env.RESEND_API_KEY) {
    return {
      status: "skipped",
      reason: "missing_api_key"
    };
  }

  const email = buildMagicLinkEmail({
    magicLink: input.magicLink,
    expiryMinutes: input.expiryMinutes
  });

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [input.toEmail],
        subject: email.subject,
        text: email.text,
        html: email.html
      })
    });

    if (!response.ok) {
      const errorBody = await response.text();
      return {
        status: "failed",
        reason: errorBody.slice(0, 500),
        statusCode: response.status
      };
    }

    const payload = (await response.json()) as { id?: string };
    return {
      status: "sent",
      providerMessageId: typeof payload.id === "string" ? payload.id : null
    };
  } catch (error) {
    logger.error("magic_link_email_transport_error", {
      toEmail: input.toEmail,
      error: error instanceof Error ? error.message : "unknown"
    });
    return {
      status: "failed",
      reason: error instanceof Error ? error.message : "unknown"
    };
  }
}
