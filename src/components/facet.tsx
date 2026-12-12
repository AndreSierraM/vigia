"use client";

import { ChevronsUpDown } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { number, place } from "@/lib/format";
import type { Option } from "@/lib/queries";

export function Facet({
  label,
  all,
  value,
  options,
  searchable = false,
  onChange,
}: Readonly<{
  label: string;
  all: string;
  value: string;
  options: Option[];
  searchable?: boolean;
  onChange: (value: string) => void;
}>) {
  const [open, setOpen] = useState(false);
  const known = options.some((option) => option.value === value);
  const list = known || !value ? options : [...options, { value, label: place(value), contracts: 0 }];
  const selected = list.find((option) => option.value === value);

  function pick(next: string) {
    setOpen(false);
    onChange(next === value ? "" : next);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button variant="outline" aria-label={label} className="h-10 w-52 border-input bg-card justify-between gap-2 px-3 font-normal" />
        }
      >
        <span className={`truncate ${value ? "" : "text-muted-foreground"}`}>{selected?.label ?? all}</span>
        <ChevronsUpDown className="size-3.5 opacity-50" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-0">
        <Command>
          {searchable ? <CommandInput placeholder={`Busca ${label.toLowerCase()}`} /> : null}
          <CommandList>
            <CommandEmpty>Nada con ese nombre</CommandEmpty>
            <CommandGroup>
              <CommandItem value={all} data-checked={value === ""} onSelect={() => pick("")}>
                {all}
              </CommandItem>
              {list.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.label}
                  data-checked={option.value === value}
                  onSelect={() => pick(option.value)}
                >
                  <span className="flex-1 truncate">{option.label}</span>
                  <span className="font-mono text-xs text-muted-foreground">{number(option.contracts)}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
