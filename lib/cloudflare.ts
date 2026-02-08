export type D1ResultMeta = {
  changes?: number;
};

export type D1RunResult = {
  success: boolean;
  meta?: D1ResultMeta;
};

export type D1AllResult<T> = {
  results: T[];
};

export type D1PreparedStatement = {
  bind: (...values: unknown[]) => D1PreparedStatement;
  first: <T = Record<string, unknown>>() => Promise<T | null>;
  all: <T = Record<string, unknown>>() => Promise<D1AllResult<T>>;
  run: () => Promise<D1RunResult>;
};

export type D1Binding = {
  prepare: (query: string) => D1PreparedStatement;
};

export type R2ObjectBody = {
  arrayBuffer: () => Promise<ArrayBuffer>;
  httpMetadata?: {
    contentType?: string;
  };
};

export type R2PutOptions = {
  httpMetadata?: {
    contentType?: string;
  };
};

export type R2Binding = {
  put: (
    key: string,
    value: ArrayBuffer | ArrayBufferView | Blob | string,
    options?: R2PutOptions
  ) => Promise<void>;
  get: (key: string) => Promise<R2ObjectBody | null>;
  delete: (key: string) => Promise<void>;
};

export type ImagesBinding = {
  input: (value: ArrayBuffer | ArrayBufferView | ReadableStream) => {
    transform: (options: Record<string, unknown>) => {
      output: (options: { format: string; quality?: number }) => Promise<{
        response: () => Response;
      }>;
    };
  };
};

export type ServiceBinding = {
  fetch: (request: Request | string, init?: RequestInit) => Promise<Response>;
};

export type QueueBinding = {
  send: (message: unknown) => Promise<void>;
};

export type CloudflareEnvBindings = {
  DB?: D1Binding;
  HISTORY?: R2Binding;
  IMAGES?: ImagesBinding;
  IMAGE_PROCESSOR?: ServiceBinding;
  PROCESSING_QUEUE?: QueueBinding;
  EMAIL_QUEUE?: QueueBinding;
};

const REQUEST_CONTEXT_SYMBOL = Symbol.for("__cloudflare-request-context__");
type CloudflareRequestContext = {
  env?: CloudflareEnvBindings;
};

export function getCloudflareEnvBindings(): CloudflareEnvBindings {
  const context = (globalThis as Record<symbol, CloudflareRequestContext | undefined>)[
    REQUEST_CONTEXT_SYMBOL
  ];
  return context?.env ?? {};
}

export async function runWithCloudflareEnvBindings<T>(
  env: CloudflareEnvBindings,
  callback: () => Promise<T>
): Promise<T> {
  const globalStore = globalThis as Record<symbol, CloudflareRequestContext | undefined>;
  const previousContext = globalStore[REQUEST_CONTEXT_SYMBOL];

  globalStore[REQUEST_CONTEXT_SYMBOL] = {
    env: {
      ...(previousContext?.env ?? {}),
      ...env
    }
  };

  try {
    return await callback();
  } finally {
    if (previousContext) {
      globalStore[REQUEST_CONTEXT_SYMBOL] = previousContext;
    } else {
      delete globalStore[REQUEST_CONTEXT_SYMBOL];
    }
  }
}
