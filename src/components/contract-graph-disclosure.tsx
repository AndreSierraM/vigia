"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Network } from "lucide-react";
import type { ContractNetwork } from "@/lib/contract-network";

const InteractiveGraph = dynamic(() => import("./contract-graph").then(m => m.ContractGraph), {
  loading: () => <p className="mt-2 text-sm text-soft" role="status">Cargando relaciones documentadas…</p>,
});

// The factual evidence stays in the dossier. Load the graph UI only when the
// reader opens this section; don't add a graph to the public atlas or list.
export function ContractGraphDisclosure({network}: {network: ContractNetwork}) {
  const [opened, setOpened] = useState(false);
  return <details className="no-print border-t py-2" onToggle={e => {
    if (e.currentTarget.open) setOpened(true);
  }}>
    <summary className="flex min-h-11 items-center gap-2 font-medium">
      <Network aria-hidden className="size-4"/> Explorar relaciones documentadas
    </summary>
    {opened && <InteractiveGraph network={network}/>}
  </details>;
}
