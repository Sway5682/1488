# Project memory

## Product intent & audience

- AliExpress order tracker web app for personal/local use.
- Displays a header, summary cards, and an orders table.
- UI is in Russian (e.g., "Всего заказов", "Повесил на карту", "Отправлено", "Доехало").
- Audience likely Russian-speaking individuals or small operators tracking AliExpress orders locally on their own machine.

## Brand personality & voice

- UI language: Russian. Tone is utilitarian/functional for order tracking.

## Visual design & UX direction

- Layout comprises a header, summary cards, and an orders table.
- Summary cards: total orders, posted ("Повесил на карту"), sent ("Отправлено"), delivered ("Доехало").
- Orders support screenshot images (uploaded, stored locally), shown in table and edit form.
- Screenshot upload limit: 10 MB per file.
- React + Vite frontend.

## Decisions, constraints & rationale

- Data persistence: browser LocalStorage only — no backend, no network calls.
- Supabase fully removed (client code, dependency, migration files, connection settings all deleted).
- Orders, order states, summary card calculations, and screenshots all read from and write to LocalStorage.
- Data is tied to the specific browser/computer; clearing site data erases it; no cross-device sync.
- Large screenshots consume LocalStorage quota; users should keep image sizes modest.
- Stack confirmed: Vite + React, npm ecosystem.
- Root-flattened structure remains in effect; dev server runs from root.

## Open questions & assumptions

- LocalStorage schema/shape (keys, data structure) not explicitly documented here.
- Full feature set beyond header, summary cards, orders table, and screenshots is unknown.
- Whether all Supabase artifacts have been fully purged from config is assumed but not exhaustively verified.
- No explicit `.bolt/prompt` instructions exist; all context is inferred.