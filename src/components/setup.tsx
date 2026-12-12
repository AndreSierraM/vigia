const STEPS = ["cp .env.example .env.local", "pnpm db:setup", "pnpm ingest"];

export function Setup({ reason }: Readonly<{ reason: string }>) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-24">
      <p className="font-mono text-xs uppercase tracking-wider text-faint">Falta un paso</p>
      <h1 className="mt-2 text-2xl font-medium tracking-tight">Todavía no hay datos en ClickHouse</h1>
      <p className="mt-2 text-sm text-soft">{reason}</p>
      <ol className="mt-8 space-y-2 font-mono text-sm">
        {STEPS.map((step, index) => (
          <li key={step} className="flex gap-4 border-b border-line py-2">
            <span className="text-faint">{index + 1}</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
    </main>
  );
}
