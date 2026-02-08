#!/usr/bin/env tsx

import { ensureAdminUser } from "../lib/store/memory-store";

function getEmailArg(argv: string[]): string | null {
  const emailFlagIndex = argv.indexOf("--email");
  if (emailFlagIndex === -1) {
    return null;
  }

  return argv[emailFlagIndex + 1] ?? null;
}

function main() {
  const email = getEmailArg(process.argv);
  if (!email) {
    console.error("Usage: pnpm tsx scripts/seed-admin.ts --email admin@example.com");
    process.exit(1);
  }

  const user = ensureAdminUser(email);
  console.log(
    JSON.stringify(
      {
        userId: user.id,
        email: user.email,
        role: user.role,
        note: "Admin user seeded into in-memory development store."
      },
      null,
      2
    )
  );
}

main();
