export function loadEnv(): void {
  for (const file of [".env.local", ".env"]) {
    try {
      process.loadEnvFile(file);
    } catch {}
  }
}

export function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta la variable ${name}. Cópiala de .env.example a .env.local.`);
  return value;
}
