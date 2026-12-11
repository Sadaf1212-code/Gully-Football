# Rules for the coding agent

Project plan: PLAN.md. Read only the section you need.

- TypeScript strict. No `any`.
- `src/sim/` must not import Three.js, PeerJS or touch the DOM.
- All tuning numbers go in `src/config/`.
- Keep files under about 200 lines.
- Do only the requested task. Do not refactor other code.
- Do not add a new library without asking.
- Do not break working features.
- Do not open the browser to test unless asked.
- Reply briefly: what changed and how to test it.
