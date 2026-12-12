import { createClient, type ClickHouseClient } from "@clickhouse/client";

let client: ClickHouseClient | undefined;

export function clickhouse(): ClickHouseClient {
  client ??= createClient({
    url: process.env.CLICKHOUSE_URL?.trim() || "http://127.0.0.1:8123",
    username: process.env.CLICKHOUSE_USER ?? "default",
    password: process.env.CLICKHOUSE_PASSWORD ?? "",
    database: process.env.CLICKHOUSE_DATABASE ?? "default",
  });
  return client;
}

export interface Measured<T> {
  rows: T[];
  rowsRead: number;
}

export async function measured<T>(query: string, params: Record<string, unknown> = {}): Promise<Measured<T>> {
  const result = await clickhouse().query({
    query,
    query_params: params,
    format: "JSONEachRow",
    // count() and uniqExact() are UInt64. This dashboard expects numeric counts, not strings.
    clickhouse_settings: { wait_end_of_query: 1, output_format_json_quote_64bit_integers: 0 },
  });
  const summary = result.response_headers["x-clickhouse-summary"];
  const rowsRead = typeof summary === "string" ? Number(JSON.parse(summary).read_rows ?? 0) : 0;
  return { rows: await result.json<T>(), rowsRead };
}

export async function rows<T>(query: string, params: Record<string, unknown> = {}): Promise<T[]> {
  return (await measured<T>(query, params)).rows;
}

export async function insert<T>(table: string, values: T[]): Promise<void> {
  if (values.length === 0) return;
  await clickhouse().insert({ table, values, format: "JSONEachRow" });
}
