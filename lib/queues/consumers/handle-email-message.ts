import { sendMagicLinkEmail } from "@/lib/email/send-magic-link";
import { logger } from "@/lib/observability/logger";
import type { MagicLinkEmailQueueMessage } from "@/lib/queues/messages";

export async function handleMagicLinkEmailMessage(message: MagicLinkEmailQueueMessage): Promise<void> {
  if (message.noop || !message.magicLink) {
    logger.info("magic_link_email_noop", {
      email: message.toEmail
    });
    return;
  }

  const delivery = await sendMagicLinkEmail({
    toEmail: message.toEmail,
    magicLink: message.magicLink,
    expiryMinutes: message.expiryMinutes
  });

  if (delivery.status === "sent") {
    logger.info("magic_link_email_sent", {
      email: message.toEmail,
      providerMessageId: delivery.providerMessageId
    });
    return;
  }

  if (delivery.status === "skipped") {
    logger.warn("magic_link_email_skipped", {
      email: message.toEmail,
      reason: delivery.reason
    });
    logger.info("magic_link_dev_url", {
      email: message.toEmail,
      url: message.magicLink
    });
    return;
  }

  logger.error("magic_link_email_failed", {
    email: message.toEmail,
    reason: delivery.reason,
    statusCode: delivery.statusCode
  });

  throw new Error(`Magic-link delivery failed: ${delivery.reason}`);
}
