export function Section({
  label,
  title,
  note,
  children,
}: Readonly<{ label: string; title: string; note?: string; children: React.ReactNode }>) {
  return (
    <section className="border-t border-line py-10">
      <p className="font-mono text-xs uppercase tracking-wider text-faint">{label}</p>
      <h2 className="mt-2 text-xl font-medium tracking-tight">{title}</h2>
      {note ? <p className="mt-1 max-w-2xl text-sm text-soft">{note}</p> : null}
      <div className="mt-6">{children}</div>
    </section>
  );
}
