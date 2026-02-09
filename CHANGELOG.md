# Changelog

All notable changes to this project are documented in this file.

## [0.1.1] - 2026-02-09

### Fixed

- History API contract alignment:
  - `HistoryItem` schema now explicitly requires `originalUrl`, `outputUrl`, and `downloadUrl`.
- History asset route refactor:
  - extracted shared auth/item-lookup/read/response helper for:
    - `GET /api/history/[itemId]/original`
    - `GET /api/history/[itemId]/output`
    - `GET /api/history/[itemId]/download`
  - removed redundant `Uint8Array.from(...)` copies in response path.
- Local history policy cleanup:
  - removed unused `quota` input from `shouldPersistLocalHistoryEntry`.
  - removed empty-string fallback for `outputDataUrl` to avoid invalid `<img src="">` behavior.
- UI polish:
  - toast error colors now use CSS custom properties (`--toast-error-*`).
  - dashboard history thumbnails switched to `object-fit: contain`.
  - grace placeholder text changed to user-facing wording: `Resubscribe to view output`.

## [0.1.0] - 2026-02-08

### Added

- Invite-only auth flow with admin-generated invite codes and magic-link sign in.
- Homepage-first upload workbench with a unified preview/processing/result stage.
- Multi-input image ingestion: click upload, drag-drop, clipboard paste, and image URL.
- Client-side local history for free users.
- Queue-ready async architecture:
  - image processing queue (`tethys-processing`)
  - email dispatch queue (`tethys-email`)
  - queue consumer worker (`tethys-queue-consumers`)
- Job status and download endpoints for queued processing:
  - `GET /api/images/jobs/[jobId]`
  - `GET /api/images/jobs/[jobId]/download`
- Admin user management improvements:
  - table-based management UI
  - manual Pro assignment with optional `manualPlanExpiresAt`
  - deterministic entitlement precedence and admin forced-Pro
- Stripe-disabled admin-managed mode:
  - billing UI hidden when Stripe config is absent
  - webhook route safely ignored in no-Stripe mode

### Changed

- Unified display area maximum size from `600` to `400` for both width and height.
- Homepage and shared layout now render with dynamic session-aware behavior.
- Quota decision now uses effective entitlement resolution.

### Infrastructure

- Added D1 migration: `0003_subscriptions_manual_plan_expires_at.sql`.
- Updated Cloudflare bindings for queue producers/consumers.
- Added queue consumer worker configuration and deployment path.

### Notes

- Processing and email still have safe inline fallback when queue bindings are unavailable.
- Current production deployment target: `rm.wpista.com`.
