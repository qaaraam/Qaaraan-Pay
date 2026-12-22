/**
 * The app's own queries go through Prisma Postgres's connection pooler, which copes with many
 * serverless instances. Only the host differs. Migrations keep the direct address.
 */
export function appDatabaseUrl(url: string) {
  return url.replace("@db.prisma.io", "@pooled.db.prisma.io");
}
