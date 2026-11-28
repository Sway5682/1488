# Project memory

## Product intent & audience

- Web application with app code, configuration, and database setup.
- Specific purpose and audience not yet identified.

## Brand personality & voice

- Not enough context to infer.

## Visual design & UX direction

- Not enough context to infer.

## Decisions, constraints & rationale

- Project was reorganized: all files moved from a nested `project/` folder to the repository root; the empty `project/` folder was deleted.
- Root previously contained placeholder/stub files (including an incomplete dependency list); these were overwritten by the real, complete versions from `project/`.
- Dev server expects app files at the top-level (root) location — this was the rationale for flattening the structure.
- Lock file from `project/` was the complete one; the root stub had an incomplete dependency list.

## Open questions & assumptions

- Tech stack details (framework, database type) not yet confirmed — presence of a lock file and dev server suggests a Node.js/npm ecosystem.
- App purpose, features, and intended users are unknown.
- Whether any additional scaffolding artifacts or config adjustments remain after the folder flatten is unverified.