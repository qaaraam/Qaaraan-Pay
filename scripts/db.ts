/**
 * Local PostgreSQL 17 for development and tests. No install needed.
 *
 *   npm run db          start it (keep this terminal open; Ctrl+C stops it)
 *
 * The data lives in .pgdata/ (git-ignored). The user, password, port and
 * database name are read from DATABASE_URL in .env.
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";

const url = new URL(process.env.DATABASE_URL ?? "");
if (!["localhost", "127.0.0.1"].includes(url.hostname)) {
  throw new Error("scripts/db.ts only runs a local database. DATABASE_URL must point to localhost.");
}

const dir = path.resolve(".pgdata");
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  port: Number(url.port || 5432),
  persistent: true,
  onLog: () => {},
});

async function main() {
  const fresh = !fs.existsSync(path.join(dir, "PG_VERSION"));
  if (fresh) await pg.initialise();
  await pg.start();
  const names = [url.pathname.slice(1), url.pathname.slice(1) + "_test"];
  const client = pg.getPgClient();
  await client.connect();
  for (const name of names) {
    const found = await client.query("select 1 from pg_database where datname = $1", [name]);
    if (!found.rowCount) await pg.createDatabase(name);
  }
  await client.end();
  console.log(`PostgreSQL 17 is running on port ${url.port}: ${names.join(", ")}. Ctrl+C to stop.`);
}

async function stop() {
  await pg.stop().catch(() => {});
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

main().catch(async (error) => {
  console.error(error);
  await pg.stop().catch(() => {});
  process.exit(1);
});
