type LogLevel = "debug" | "info" | "warn" | "error";

type LogRecord = {
  level: LogLevel;
  message: string;
  ts: string;
  context?: Record<string, unknown>;
};

function emit(level: LogLevel, message: string, context?: Record<string, unknown>) {
  const payload: LogRecord = {
    level,
    message,
    ts: new Date().toISOString(),
    context
  };

  const serialized = JSON.stringify(payload);
  if (level === "error") {
    console.error(serialized);
    return;
  }

  if (level === "warn") {
    console.warn(serialized);
    return;
  }

  console.log(serialized);
}

export const logger = {
  debug: (message: string, context?: Record<string, unknown>) => emit("debug", message, context),
  info: (message: string, context?: Record<string, unknown>) => emit("info", message, context),
  warn: (message: string, context?: Record<string, unknown>) => emit("warn", message, context),
  error: (message: string, context?: Record<string, unknown>) => emit("error", message, context)
};
