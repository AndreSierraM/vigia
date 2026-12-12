import { createClient, type ClickHouseClient } from "@clickhouse/client";

let client: ClickHouseClient | undefined;

export function clickhouse(): ClickHouseClient {
  client ??= createClient({
    url: process.env.CLICKHOUSE_URL ?? "http://localhost:8123",
    username: process.env.CLICKHOUSE_USER ?? "default",
    password: process.env.CLICKHOUSE_PASSWORD ?? "",
    database: process.env.CLICKHOUSE_DATABASE ?? "default",
  });
  return client;
}

export async function rows<T>(query: string, params: Record<string, unknown> = {}): Promise<T[]> {
  const result = await clickhouse().query({ query, query_params: params, format: "JSONEachRow" });
  return result.json<T>();
}

export async function insert<T>(table: string, values: T[]): Promise<void> {
  if (values.length === 0) return;
  await clickhouse().insert({ table, values, format: "JSONEachRow" });
}
