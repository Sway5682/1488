# Project memory

## Product intent & audience

- AliExpress order tracker web app.
- Displays a header, summary cards, and an orders table.
- Audience likely individuals or small operators tracking AliExpress orders.

## Brand personality & voice

- Not enough context to infer.

## Visual design & UX direction

- Layout comprises a header, summary cards, and an orders table.
- React + Vite frontend.

## Decisions, constraints & rationale

- Backend/database: Supabase; connection via `.env` variables (Supabase URL + anon key) read by the browser app.
- Stack confirmed: Vite + React, npm ecosystem.
- Root-flattened structure (from prior `project/` move) remains in effect; dev server must run from root.
- Blank/white preview was not a port-mapping issue — the dev server had started before the folder move and lost track of app files, so it served the shell without injecting env values, causing a startup crash. Fix: reinstall deps at root + restart/reopen preview tab.

## Open questions & assumptions

- Supabase schema, migrations, and auth model not yet inspected.
- Full feature set beyond header, summary cards, and orders table is unknown.
- Whether all config/scaffolding artifacts are correct post-flatten is assumed but not fully verified.
- No explicit `.bolt/prompt` instructions exist; all context is inferred.