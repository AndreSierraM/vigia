import { readFile } from "node:fs/promises";

import { clickhouse } from "../src/lib/clickhouse";
import { loadEnv } from "../src/lib/env";

loadEnv();

const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
const statements = schema.split(/;\s*$/m).map((statement) => statement.trim()).filter(Boolean);

for (const statement of statements) {
  await clickhouse().command({ query: statement });
  console.log(`listo: ${statement.split("\n")[0]}`);
}

await clickhouse().close();
