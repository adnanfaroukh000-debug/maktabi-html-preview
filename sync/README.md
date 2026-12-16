# SH-500 shared journal

The paired journal covers reservations, releases, issues, returns, cuts, inspection and closure. Derived costs and operating indicators are recomputed from the journal. Other demo records and the original application are independent. Pairing is optional and never imports or erases a local journal.

## Local verification

Use Node 24. Run `node sync/server.mjs /absolute/private/path/sh500.sqlite --pair` from the project root with a private path outside the checkout. The development server listens on loopback port 8787. Store the generated 64-character code privately. A new --pair creates a separate empty journal. Start again without that option to use the same database. Use two independent browsers on the same host for the local exercise.

Run `node tools/check-sync.mjs` with playwright-core, Chrome and WebKit installed. It uses isolated temporary storage. Run `node tools/check-sync-db.cjs` with @electric-sql/pglite 0.3.14 to exercise the migration and permissions in an empty embedded PostgreSQL instance. The tests never need real staff or customer data.

## Hosted setup

Use an approved Supabase project. Inspect its existing schema and apply the SH-500 migration once. The browser roles have no direct table access. The service key belongs exclusively in the function environment. Build with `node tools/build-sync.mjs` and deploy the three files from .git/sh500-edge as a single Edge Function with entrypoint index.js. The endpoint validates its own private bearer capability, so the gateway must allow the request to reach that check. The allowed browser origin is the project GitHub Pages host.

Provision separate empty test and demo journals as database administrator. Generate a cryptographically random 32-byte value locally, encode it as lowercase hex, hash that ASCII string with SHA-256 and insert only the hex digest as id. Keep the original private. Never commit the code, put it in a URL or store it in the web root. Each holder has full read and append access to that journal. Rotate by replacing the digest. There are no employee identities, individual revocations or per-role controls. Only use fictional records.

Configure sync-config.js with the deployed HTTPS endpoint after provisioning. Test on the actual Pages origin with an empty isolated journal before handing out a demo code. A connected tab checks for updates every five seconds while visible. Writes use server timestamps, request deduplication and a revision match. On conflicts review the new state. On loss of connectivity writes pause until refresh. Pairing uses sessionStorage. Disconnect explicitly on shared devices. Browser session restore may preserve tab storage.

The journal is a bounded JSON snapshot with at most 1,000 entries. It is intended for the SH-500 sample, not an operational ERP. A production rollout needs authenticated memberships, auditing, throttling, backups and a transactional event store.
