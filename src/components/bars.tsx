export interface Bar {
  key: string;
  label: string;
  detail: string;
  value: number;
  display: string;
}

export function Bars({ items }: Readonly<{ items: Bar[] }>) {
  const top = Math.max(...items.map((item) => item.value), 1);

  return (
    <ul className="divide-y divide-line">
      {items.map((item) => (
        <li key={item.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm">{item.label}</p>
            <p className="font-mono text-xs text-faint">{item.detail}</p>
          </div>
          <p className="font-mono text-sm">{item.display}</p>
          <div className="col-span-2 mt-2 h-1 bg-line">
            <div className="h-full bg-paper" style={{ width: `${(item.value / top) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
