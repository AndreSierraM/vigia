"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { WorkspaceView } from "@/lib/explorer";

// Old bookmarks used a hash to open inline content. Replace only those fixed
// destinations, using URLs already rebuilt from validated server parameters.
export function LegacyWorkspaceLink({hrefs}: {hrefs:Record<WorkspaceView,string>}) {
  const router = useRouter();
  useEffect(() => {
    const hash = window.location.hash;
    if (hash === "#hallazgos") router.replace(hrefs.expedientes+"#hallazgos");
    else if (hash === "#metodologia") router.replace(hrefs.metodo);
  }, [hrefs.expedientes,hrefs.metodo,router]);
  return null;
}
