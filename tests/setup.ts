import "dotenv/config";

// Tests always use the separate test database, never the real one.
const url = new URL(process.env.DATABASE_URL!);
if (url.hostname !== "localhost" && url.hostname !== "127.0.0.1") throw new Error("Tests only run against a local database.");
url.pathname = "/qaaraan_pay_test";
process.env.DATABASE_URL = url.toString();
process.env.QP_SKIP_PWNED_CHECK = "1"; // no calls to the internet from tests
process.env.BETTER_AUTH_URL = "http://localhost:3400";
