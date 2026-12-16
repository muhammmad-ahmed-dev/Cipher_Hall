/**
 * Fails fast at startup when required configuration is missing or unsafe,
 * instead of failing on the first request in production.
 */
export function validateEnv(config: Record<string, unknown>): Record<string, unknown> {
  const errors: string[] = [];
  const url = config.DATABASE_URL;
  if (typeof url !== 'string' || !/^postgres(ql)?:\/\//.test(url)) {
    errors.push('DATABASE_URL must be a postgresql:// connection string');
  }
  const secret = config.JWT_SECRET;
  if (typeof secret !== 'string' || secret.length < 32) {
    errors.push('JWT_SECRET must be at least 32 characters');
  }
  if (errors.length) throw new Error(`Invalid environment configuration:\n - ${errors.join('\n - ')}`);
  return config;
}
