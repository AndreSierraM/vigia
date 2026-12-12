import { loadEnv } from "../src/lib/env";
import { supplierBatch } from "../src/lib/supplier-server";

async function readToken() {
  if (process.stdin.isTTY) throw new Error("No se aceptan claves por la terminal.");
  let token = "";
  for await (const chunk of process.stdin) {
    token += chunk;
    if (token.length > 260) throw new Error("Credencial no válida.");
  }
  return token.trim();
}

async function run() {
  loadEnv();
  const args = process.argv.slice(2);
  const live = args[0] === "--live";
  const token = live && process.env.CROMA_API_KEY?.trim() ? await readToken() : undefined;
  const batch = await supplierBatch({ recordIds: live ? args.slice(1) : args, live, token });
  console.log(JSON.stringify(batch, null, 2));
  if (live && batch.results.some(r => r.supplier.status !== "observed")) process.exitCode = 2;
}

run().catch(() => {
  // Never log inputs, credentials, upstream payloads, or exception details.
  console.error("No se pudo consultar el lote. Revisa los IDs, permisos y cupo en docs/RISK_METHODOLOGY.md.");
  process.exitCode = 1;
});
