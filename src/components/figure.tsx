export function Figure({ label, value, detail }: Readonly<{ label: string; value: string; detail?: string }>) {
  return (
    <div className="border-l border-line pl-4">
      <p className="font-mono text-xs uppercase tracking-wider text-faint">{label}</p>
      <p className="mt-2 font-mono text-3xl tracking-tight">{value}</p>
      {detail ? <p className="mt-1 text-sm text-soft">{detail}</p> : null}
    </div>
  );
}
