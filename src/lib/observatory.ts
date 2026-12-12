import { parseFilters } from "./filters";
import { usesSharedCroma } from "./public-croma";
import { key } from "./territory";

export function dashboardFilters(input: Parameters<typeof parseFilters>[0]) {
  const filters = parseFilters(input);
  return { ...filters, municipality: key(filters.municipality) };
}

export function dataSource() {
  if (usesSharedCroma()) return "croma-public";
  return process.env.CLICKHOUSE_DATABASE === "vigia_demo" ? "clickhouse-demo" : "clickhouse-direct";
}
