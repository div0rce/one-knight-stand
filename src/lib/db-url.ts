export function isRemoteLibsqlUrl(url: string) {
  const trimmed = url.trim();
  if (trimmed.startsWith("libsql://")) return true;
  return trimmed.startsWith("https://") && trimmed.includes(".turso.io");
}

export function requireDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  return url;
}

export function requireAuthTokenIfRemote(url: string) {
  if (!isRemoteLibsqlUrl(url)) return;
  const token = process.env.DATABASE_AUTH_TOKEN?.trim();
  if (!token) {
    throw new Error("DATABASE_AUTH_TOKEN is required for remote DATABASE_URL");
  }
}
