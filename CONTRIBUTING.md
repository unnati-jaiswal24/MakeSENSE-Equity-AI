# Contributing to MakeSENSE Equity AI

Thanks for contributing. MakeSENSE uses React for the frontend, Express for the API, PostgreSQL and Prisma for accounts and private report history, and Python LangGraph for the equity research workflow.

## Set up locally

You'll need Node.js compatible with the project's Prisma version, Python 3, and a running PostgreSQL server.

1. Fork and clone the repository, then create a branch for your change.
2. From the repository root, install dependencies:

   ```bash
   npm --prefix client ci
   npm --prefix server ci
   python3 -m venv .venv
   .venv/bin/python -m pip install -r server/requirements-dev.txt
   ```

3. Create a local PostgreSQL database named `makesense_dev`. Set `DATABASE_URL`, `JWT_ACCESS_SECRET`, and `CLIENT_ORIGIN` in `server/.env`. For the default Vite port, set `CLIENT_ORIGIN` to `http://localhost:5173`. Generate a local JWT secret with `openssl rand -hex 32`.
4. Apply the committed migrations and generate the Prisma client:

   ```bash
   cd server
   npx prisma migrate deploy --config prisma7.config.ts
   npx prisma generate --config prisma7.config.ts
   ```

5. Start Express and Vite in separate terminals. Run these commands from the repository root:

   ```bash
   PYTHON_BIN="$PWD/.venv/bin/python" npm --prefix server start
   ```

   ```bash
   npm --prefix client run dev
   ```

Open `http://localhost:5173`. To check the full flow, create a test account, generate a filing-backed PDF, and reopen it from **Recent Analyses**.

## Run checks

From the repository root:

```bash
npm --prefix client test
npm --prefix client run build
PYTHON_BIN="$PWD/.venv/bin/python" npm --prefix server test
.venv/bin/python -m pytest server/tests
git diff --check
```

For changes to authentication, migrations, or report ownership, also run the isolated database tests documented in [Authentication and 4NF](documentation/authentication-and-4nf.md). Use `makesense_test` for integration tests:

```bash
PYTHON_BIN="$PWD/.venv/bin/python" npm --prefix server run test:integration
```

## Open a pull request

- Describe what changed, how you tested it, and any known limitations. Include screenshots for visible UI changes.
- For filing-data changes, include the original filing, fiscal period, and units. See the [filing coverage guide](documentation/filing-coverage.md).
- For schema changes, include the Prisma migration. Keep credentials, `.env` files, generated client files, and personal editor or coding-assistant settings out of the commit.
- For a report privacy change, verify that a second account cannot open or download the first account's report.
