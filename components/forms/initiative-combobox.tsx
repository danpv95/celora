'use client';

import * as React from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';

export interface InitiativeOption {
  id: string;
  name: string;
  clientName: string | null;
  externalId: string | null;
  type: 'project' | 'support';
}

interface InitiativeComboboxProps {
  initiatives: InitiativeOption[];
  value?: string;
  onChange?: (value: string) => void;
  required?: boolean;
  /** name attribute for the hidden input (used in FormData) */
  name?: string;
  placeholder?: string;
  /**
   * If provided, the combobox defaults to showing only these initiative IDs.
   * A "Ver todas" toggle lets the user expand to the full list.
   * If empty/undefined → shows all (existing behavior).
   */
  assignedIds?: string[];
}

export function InitiativeCombobox({
  initiatives,
  value,
  onChange,
  required,
  name = 'initiativeId',
  placeholder = 'Buscar iniciativa…',
  assignedIds,
}: InitiativeComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const [internalValue, setInternalValue] = React.useState(value ?? '');
  // showAll: only relevant when assignedIds is provided and non-empty
  const hasFilter = assignedIds !== undefined && assignedIds.length > 0;
  const [showAll, setShowAll] = React.useState(!hasFilter);

  const selectedId = value !== undefined ? value : internalValue;

  function handleSelect(id: string) {
    const newVal = id === selectedId ? '' : id;
    if (onChange) {
      onChange(newVal);
    } else {
      setInternalValue(newVal);
    }
    setOpen(false);
  }

  const selected = initiatives.find((i) => i.id === selectedId);

  // Effective list: filtered to assignedIds when not showing all
  const effectiveList = React.useMemo(() => {
    if (!hasFilter || showAll) return initiatives;
    return initiatives.filter((i) => assignedIds!.includes(i.id));
  }, [initiatives, assignedIds, hasFilter, showAll]);

  // Group by client
  const grouped = React.useMemo(() => {
    const map = new Map<string, InitiativeOption[]>();
    for (const i of effectiveList) {
      const key = i.clientName ?? 'Sin cliente';
      const arr = map.get(key) ?? [];
      arr.push(i);
      map.set(key, arr);
    }
    return map;
  }, [effectiveList]);

  return (
    <div className="flex flex-col gap-1">
      {/* Hidden input for FormData compatibility */}
      <input
        type="hidden"
        name={name}
        value={selectedId}
        required={required}
      />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-full justify-between bg-zinc-800 border-zinc-700 text-zinc-100 hover:bg-zinc-700 font-normal h-10 px-3"
          >
            <span className="truncate">
              {selected
                ? `${selected.clientName ? `[${selected.clientName}] ` : ''}${selected.name}`
                : placeholder}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
          <Command
            filter={(itemValue, search) => {
              // itemValue is the composite search string we set on CommandItem
              if (!search) return 1;
              return itemValue.toLowerCase().includes(search.toLowerCase()) ? 1 : 0;
            }}
          >
            <CommandInput placeholder="Buscar por cliente, nombre o ID…" />
            <CommandList>
              <CommandEmpty>Sin resultados.</CommandEmpty>
              {Array.from(grouped.entries()).map(([client, items]) => (
                <CommandGroup key={client} heading={client}>
                  {items.map((i) => {
                    const searchValue = `${i.clientName ?? ''} ${i.name} ${i.externalId ?? ''}`;
                    return (
                      <CommandItem
                        key={i.id}
                        value={searchValue}
                        onSelect={() => handleSelect(i.id)}
                        className="flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Check
                            className={cn(
                              'h-4 w-4 shrink-0',
                              selectedId === i.id ? 'opacity-100' : 'opacity-0',
                            )}
                          />
                          <span className="truncate">{i.name}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {i.externalId && (
                            <span className="text-xs text-zinc-500">{i.externalId}</span>
                          )}
                          <Badge
                            variant="outline"
                            className={cn(
                              'text-xs px-1.5 py-0',
                              i.type === 'project'
                                ? 'border-blue-700 text-blue-300'
                                : 'border-amber-700 text-amber-300',
                            )}
                          >
                            {i.type === 'project' ? 'Proyecto' : 'Soporte'}
                          </Badge>
                        </div>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              ))}
            </CommandList>
            {/* Toggle ver todas / solo asignadas */}
            {hasFilter && (
              <div className="border-t border-zinc-800 px-2 py-1.5">
                <button
                  type="button"
                  onClick={() => setShowAll((prev) => !prev)}
                  className="w-full text-left text-xs text-zinc-400 hover:text-zinc-200 transition px-1 py-0.5"
                >
                  {showAll
                    ? `Mostrar solo mis asignadas (${assignedIds!.length})`
                    : `Ver todas (${initiatives.length})`}
                </button>
              </div>
            )}
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
