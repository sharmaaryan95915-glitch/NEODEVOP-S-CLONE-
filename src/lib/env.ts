/** True once the MongoDB connection string is set. */
export function isDbConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI);
}

export const serverEnv = {
  mongoUri: () => {
    const v = process.env.MONGODB_URI;
    if (!v) throw new Error("Missing environment variable MONGODB_URI. Copy .env.example to .env.local and fill it in.");
    return v;
  },
  mongoDbName: () => process.env.MONGODB_DB || "payandserve_ldp",
};
