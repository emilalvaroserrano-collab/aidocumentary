# AI Documentary Engine: agent entry point

Before acting on a request to make, change, render or review a documentary, read `skills/INDEX.md`.
It routes you to the right skill. Do not edit engine source to make an ordinary documentary: pick components from the registry,
fill their parameters in project JSON, validate, render, review.

Facts every agent needs:
- Project JSON is the single source of truth (`packages/timeline/index.ts` is the schema, `schema/project.schema.json` is the reference).
- Validate before every save or render: `npm run validate -- projects/<id>.json`, or the `validate_project` MCP tool.
- Native rendering is `npm run render`; `accelerated` is a labelled draft mode, never a final deliverable.
- Tests: `npm test` (fast), `npm run test:e2e` (starts the API, renders frames).
