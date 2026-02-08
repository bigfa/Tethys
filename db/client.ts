import { getRequestContext } from "@cloudflare/next-on-pages";
import { drizzle } from "drizzle-orm/d1";

import * as schema from "@/db/schema";

type RequestEnv = {
  DB?: unknown;
};

export function getDb() {
  try {
    const { env } = getRequestContext() as { env: RequestEnv };
    if (!env?.DB) {
      return null;
    }

    return drizzle(env.DB as never, { schema });
  } catch {
    return null;
  }
}
