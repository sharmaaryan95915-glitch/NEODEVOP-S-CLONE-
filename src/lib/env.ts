/** True once the PostgreSQL connection string is set. */
export function isDbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export const serverEnv = {
  databaseUrl: () => {
    const v = process.env.DATABASE_URL;
    if (!v) throw new Error("Missing environment variable DATABASE_URL. Copy .env.example to .env.local and fill it in.");
    return v;
  },
};
