import * as React from "react";
import { User, ShieldCheck } from "lucide-react";
import { DEFAULT_APP_PREFERENCES } from "@/types/insights";
import { SocPageFrame } from "@/components/foundation/SocPageFrame";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function UserProfilePage() {
  const [alias, setAlias] = React.useState(DEFAULT_APP_PREFERENCES.displayAlias);
  const [savedMsg, setSavedMsg] = React.useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!alias.trim()) return;
    setSavedMsg(`Local session display alias updated to "${alias.trim()}". Not linked to a production account.`);
  };

  return (
    <SocPageFrame>
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cs-electric">
              ADM / User Management &amp; Profile
            </span>
            <Badge variant="warning" className="font-mono text-[10px]">
              UNAUTHENTICATED DEMO SESSION
            </Badge>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground mt-1">
            Session Profile &amp; Access Overview
          </h1>
          <p className="text-xs text-muted-foreground">
            Authentication, user directory, and RBAC are scheduled for Phase 10. No fake user identities or permissions are invented.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-6 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-5 space-y-4">
          <div className="flex items-center gap-3 border-b border-border pb-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-cs-blue/40 bg-cs-blue/15 text-cs-electric">
              <User className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">{alias || "Local Session Analyst"}</h2>
              <p className="font-mono text-[11px] text-muted-foreground">No backend identity connected</p>
            </div>
          </div>

          <div className="space-y-2 font-mono text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Auth Status</span>
              <span className="text-cs-amber">Unauthenticated (Demo Mode)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Assigned Role</span>
              <span className="text-muted-foreground">Unavailable (RBAC Phase 10)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Persistence</span>
              <span className="text-muted-foreground">In-memory browser session</span>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-2.5 border-t border-border pt-3">
            <label htmlFor="local-alias" className="font-mono text-[10px] uppercase text-muted-foreground">
              Local Display Alias (session preference only)
            </label>
            <Input
              id="local-alias"
              value={alias}
              onChange={(e) => { setAlias(e.target.value); setSavedMsg(null); }}
              className="h-9 text-xs bg-surface-sunken"
            />
            <Button type="submit" size="sm" disabled={!alias.trim()}>
              Save Local Alias
            </Button>
            {savedMsg && <p className="text-[11px] text-cs-mint font-mono">{savedMsg}</p>}
          </form>
        </section>

        <section className="lg:col-span-6 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-5 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-cs-electric" aria-hidden="true" />
            Planned Identity & RBAC (Phase 10)
          </h2>
          <p className="text-xs text-muted-foreground">
            Production account management, password hashing, session/JWT lifecycle, organization tenant isolation, and role-based permissions will be introduced alongside FastAPI + PostgreSQL.
          </p>
          <p className="text-xs font-mono text-muted-foreground">
            No passwords, tokens, or credentials are stored or displayed in this frontend workspace.
          </p>
        </section>
      </div>
    </SocPageFrame>
  );
}
