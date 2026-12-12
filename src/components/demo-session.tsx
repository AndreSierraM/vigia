"use client";

import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { demoLedger, type Ledger } from "@/lib/ledger";

type Session = { ledger: Ledger; setLedger: Dispatch<SetStateAction<Ledger>> };
const Context = createContext<Session | null>(null);

// No localStorage, server mutation or document persistence. Reload clears the simulation.
export function DemoSession({ children }: { children: ReactNode }) {
  const [ledger, setLedger] = useState(demoLedger);
  return <Context.Provider value={{ ledger, setLedger }}>{children}</Context.Provider>;
}

export function useDemoSession() {
  const value = useContext(Context);
  if (!value) throw Error("Falta la sesión local del piloto");
  return value;
}
