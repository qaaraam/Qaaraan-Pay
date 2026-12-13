import { execSync } from "node:child_process";
import "dotenv/config";

// Before any test: bring the separate test database up to the latest tables.
export default function setup() {
  const url = new URL(process.env.DATABASE_URL!);
  if (url.hostname !== "localhost" && url.hostname !== "127.0.0.1") throw new Error("Tests only run against a local database.");
  url.pathname = "/qaaraan_pay_test";
  execSync("npx prisma migrate deploy", { env: { ...process.env, DATABASE_URL: url.toString() }, stdio: "ignore" });
}
