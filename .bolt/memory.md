# Project memory

## Product intent & audience

- AliExpress order tracker web app for personal/local use.
- Displays a header, summary cards, and an orders table.
- UI is in Russian.
- Audience likely Russian-speaking individuals or small operators tracking AliExpress orders locally on their own machine.

## Brand personality & voice

- UI language: Russian. Tone is utilitarian/functional for order tracking.
- Status labels use informal/colloquial Russian (e.g., "Успешно повешен", "Решено").

## Visual design & UX direction

- Layout comprises a header, summary cards, and an orders table.
- Orders support screenshot images (uploaded, stored locally), shown in table and edit form.
- Screenshot upload limit: 10 MB per file.
- React + Vite frontend.
- Status sequence (ordered): «Успешно повешен» → «В транзите» → «На отделении» → «Решено».
- Refund actions (full refund, partial refund, refund rejection) all close the order as «Решено».
- Refund options are unavailable before «На отделении» status.
- Summary cards previously labeled "Повесил на карту", "Отправлено", "Доехало"; current status names updated to the four-step sequence above.

## Decisions, constraints & rationale

- Data persistence: browser LocalStorage only — no backend, no network calls.
- Supabase fully removed (client code, dependency, migration files, connection settings all deleted).
- Orders, order states, summary card calculations, and screenshots all read from and write to LocalStorage.
- Data is tied to the specific browser/computer; clearing site data erases it; no cross-device sync.
- Large screenshots consume LocalStorage quota; users should keep image sizes modest.
- Stack confirmed: Vite + React, npm ecosystem.
- Root-flattened structure remains in effect; dev server runs from root.
- Status rename preserves backward compatibility: old saved orders continue to display correctly after label changes.

## Open questions & assumptions

- LocalStorage schema/shape (keys, data structure, status enum values vs. labels) not explicitly documented here.
- Full feature set beyond header, summary cards, orders table, screenshots, and refund handling is unknown.
- Whether all Supabase artifacts have been fully purged from config is assumed but not exhaustively verified.
- No explicit `.bolt/prompt` instructions exist; all context is inferred.
- Whether summary card labels/counters were updated to match the new four-status terminology is assumed but not confirmed.