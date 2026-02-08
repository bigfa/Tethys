import { z } from "zod";

const envSchema = z.object({
  APP_BASE_URL: z.string().url().default("http://localhost:3000"),
  AUTH_TOKEN_SECRET: z.string().min(16).default("dev-only-change-me"),
  MAGIC_LINK_EXPIRY_MINUTES: z.coerce.number().int().positive().default(15),
  EMAIL_FROM: z.string().email().default("noreply@example.com"),
  RESEND_API_KEY: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  PAID_BURST_SOFT_THRESHOLD_PER_HOUR: z.coerce.number().int().positive().default(60),
  PAID_DAILY_SOFT_THRESHOLD: z.coerce.number().int().positive().default(500)
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  cachedEnv = envSchema.parse(process.env);
  return cachedEnv;
}

export function isStripeEnabled(env: AppEnv = getEnv()): boolean {
  return Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET);
}
