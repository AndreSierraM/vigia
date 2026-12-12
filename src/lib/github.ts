export const REPO = "croma-labs/croma-clickhouse";

const HOUR = 3_600_000;
let cached: { stars: number | null; at: number } | undefined;

export async function stars(): Promise<number | null> {
  if (cached && Date.now() - cached.at < HOUR) return cached.stars;

  try {
    const response = await fetch(`https://api.github.com/repos/${REPO}`, {
      headers: { accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(2000),
    });
    const body = (await response.json()) as { stargazers_count?: number };
    cached = { stars: response.ok ? (body.stargazers_count ?? null) : (cached?.stars ?? null), at: Date.now() };
  } catch {
    cached = { stars: cached?.stars ?? null, at: Date.now() };
  }

  return cached.stars;
}
