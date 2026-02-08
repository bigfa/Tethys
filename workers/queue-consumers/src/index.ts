import {
  getCloudflareEnvBindings,
  runWithCloudflareEnvBindings,
  type CloudflareEnvBindings
} from "../../../lib/cloudflare";
import { logger } from "../../../lib/observability/logger";
import { handleMagicLinkEmailMessage } from "../../../lib/queues/consumers/handle-email-message";
import { handleProcessImageMessage } from "../../../lib/queues/consumers/handle-process-message";
import {
  isMagicLinkEmailQueueMessage,
  isProcessImageQueueMessage,
  type TethysQueueMessage
} from "../../../lib/queues/messages";

type QueueMessage<Body = unknown> = {
  body: Body;
  ack: () => void;
  retry: () => void;
};

type QueueBatch<Body = unknown> = {
  messages: Array<QueueMessage<Body>>;
};

const worker = {
  async queue(batch: QueueBatch<TethysQueueMessage>, env: CloudflareEnvBindings): Promise<void> {
    await runWithCloudflareEnvBindings(env, async () => {
      // Ensure request-scoped helpers read bindings inside this worker runtime.
      getCloudflareEnvBindings();

      for (const queuedMessage of batch.messages) {
        try {
          const body = queuedMessage.body;

          if (isProcessImageQueueMessage(body)) {
            await handleProcessImageMessage(body);
            queuedMessage.ack();
            continue;
          }

          if (isMagicLinkEmailQueueMessage(body)) {
            await handleMagicLinkEmailMessage(body);
            queuedMessage.ack();
            continue;
          }

          logger.warn("queue_message_ignored_unknown_shape", {
            body
          });
          queuedMessage.ack();
        } catch (error) {
          logger.error("queue_message_failed", {
            error: error instanceof Error ? error.message : "unknown"
          });
          queuedMessage.retry();
        }
      }
    });
  }
};

export default worker;
