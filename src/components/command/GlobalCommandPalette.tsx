import * as React from "react";
import { useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { ALL_ZONES } from "@/app/navigation/registry";
import { useMissionControl } from "@/app/providers/missionControlState";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";

export function GlobalCommandPalette() {
  const { commandPaletteOpen, setCommandPaletteOpen } = useMissionControl();
  const [query, setQuery] = React.useState("");
  const navigate = useNavigate();

  React.useEffect(() => {
    if (!commandPaletteOpen) setQuery("");
  }, [commandPaletteOpen]);

  const handleSelect = (route: string) => {
    setCommandPaletteOpen(false);
    navigate(route);
  };

  return (
    <Dialog open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen}>
      <DialogContent className="overflow-hidden p-0 border-border bg-card text-card-foreground shadow-xl max-w-xl">
        <div className="border-b border-border px-4 pt-3.5 pb-2.5 pr-10">
          <DialogTitle className="text-xs font-semibold uppercase tracking-wider text-foreground">
            Mission Control Command Palette
          </DialogTitle>
          <DialogDescription className="text-[11px] font-mono text-muted-foreground mt-0.5">
            Search registered workspaces and navigate directly across zones.
          </DialogDescription>
        </div>
        <Command className="rounded-none bg-transparent [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-group]]:px-2 [&_[cmdk-input-wrapper]_svg]:h-4 [&_[cmdk-input-wrapper]_svg]:w-4 [&_[cmdk-input]]:h-11 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-2.5 [&_[cmdk-item]_svg]:h-4 [&_[cmdk-item]_svg]:w-4">
          <div className="relative">
            <CommandInput
              placeholder="Search workspaces and routes..."
              value={query}
              onValueChange={setQuery}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear command search"
                className="absolute right-3 top-3 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          <CommandList>
            <CommandEmpty>No matching workspaces or routes found.</CommandEmpty>
            {ALL_ZONES.map((zone, idx) => (
              <React.Fragment key={zone.id}>
                {idx > 0 && <CommandSeparator />}
                <CommandGroup heading={`${zone.code} ${zone.label}`}>
                  {zone.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <CommandItem
                        key={item.id}
                        value={`${zone.label} ${item.name} ${item.route} ${item.description}`}
                        onSelect={() => handleSelect(item.route)}
                      >
                        <Icon className="mr-2 h-4 w-4 text-cs-electric" aria-hidden="true" />
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-medium text-foreground">{item.name}</span>
                          <span className="text-[11px] text-muted-foreground truncate">{item.description}</span>
                        </div>
                        <CommandShortcut className="font-mono text-[10px]">{item.route}</CommandShortcut>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              </React.Fragment>
            ))}
          </CommandList>
          <div className="border-t border-border bg-surface-sunken px-3 py-2 flex items-center justify-between text-[11px] font-mono text-muted-foreground">
            <span>Navigation registry search</span>
            <span>↑↓ Navigate • ↵ Open • Esc Close</span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
