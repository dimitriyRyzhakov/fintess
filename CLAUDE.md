# fintess

Fitness tracker API: Fastify 4, Drizzle ORM (Postgres), Redis cache, Zod. One package, no UI.

## Layout

- `src/modules/<name>/`: `<name>.routes.ts` (HTTP), `<name>.schema.ts` (Zod), `<name>.service.ts` (logic and queries).
- `src/plugins/`: Fastify plugins (db, redis, jwt). `src/db/schema/`: tables.
- `tests/unit/` needs no services. `tests/integration/` uses mocked db and redis.

## Checks

- Typecheck: `npx tsc --noEmit -p tsconfig.build.json`
- Unit tests: `npx vitest run tests/unit`

Known red before any change: one test in `tests/unit/workouts.service.test.ts` (the mock has no `orderBy`) and two type errors in the same file under the root `tsconfig.json`. A change must not add new failures.

## Spec-Driven Development

The `sdd-engineering` plugin, from the stable channel, is enabled for this project (`.claude/settings.json`). Specs live in `specs/`, working files in `.claude/work/` (not committed).

Set up after cloning:

```bash
claude plugin marketplace add dimitriyRyzhakov/ryzhakov-ai-marketplace#stable
claude plugin install sdd-engineering@ryzhakov-ai-marketplace-stable --scope project
```
