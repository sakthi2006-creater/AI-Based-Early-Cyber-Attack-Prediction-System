import * as React from "react";
import { RotateCcw, Settings } from "lucide-react";
import { DEFAULT_APP_PREFERENCES, type ApplicationPreferences } from "@/types/insights";
import { SocPageFrame } from "@/components/foundation/SocPageFrame";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function SystemSettingsPage() {
  const [prefs, setPrefs] = React.useState<ApplicationPreferences>(DEFAULT_APP_PREFERENCES);
  const [notice, setNotice] = React.useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice("Local UI preferences updated for current session. Backend configuration is not connected.");
  };

  const handleReset = () => {
    setPrefs(DEFAULT_APP_PREFERENCES);
    setNotice("Preferences reset to approved defaults.");
  };

  return (
    <SocPageFrame>
      <section className="pb-4 border-b border-[#1C314D] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cs-electric">
              ADM / System Settings
            </span>
            <Badge variant="info" className="text-[10px] font-mono">
              Local Preferences Only
            </Badge>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Application Settings</h1>
          <p className="text-xs text-muted-foreground max-w-2xl">
            Configure local interface preferences for your current browser session. Backend, database, and sensor configurations remain read-only.
          </p>
        </div>

        <Button variant="outline" size="sm" className="h-9 text-xs shrink-0 border-[#2E4F7D] bg-[#0B1728]" onClick={handleReset}>
          <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Reset to Defaults
        </Button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <form onSubmit={handleSave} className="lg:col-span-7 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-6 space-y-5">
          <div className="pb-3 border-b border-border/60">
            <h2 className="type-section-title flex items-center gap-2">
              <Settings className="h-4 w-4 text-cs-electric" aria-hidden="true" />
              Interface Preferences
            </h2>
            <p className="text-[13px] text-muted-foreground mt-0.5">Session-only settings applied immediately in this browser.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <label htmlFor="pref-density" className="font-mono text-[10px] uppercase text-muted-foreground">
                Interface Density
              </label>
              <select
                id="pref-density"
                value={prefs.density}
                onChange={(e) => setPrefs((p) => ({ ...p, density: e.target.value as ApplicationPreferences["density"] }))}
                className="w-full h-9 rounded-md border border-input bg-surface-sunken px-3 font-mono text-foreground"
              >
                <option value="comfortable">Comfortable</option>
                <option value="compact">Compact</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="pref-default-ws" className="font-mono text-[10px] uppercase text-muted-foreground">
                Default Landing Workspace
              </label>
              <select
                id="pref-default-ws"
                value={prefs.defaultWorkspace}
                onChange={(e) => setPrefs((p) => ({ ...p, defaultWorkspace: e.target.value }))}
                className="w-full h-9 rounded-md border border-input bg-surface-sunken px-3 font-mono text-foreground"
              >
                <option value="/watch/overview">WATCH — Command Overview</option>
                <option value="/watch/live-network">WATCH — Live Network</option>
                <option value="/detect/overview">DETECT — AI Threat Detection</option>
                <option value="/trace/explorer">TRACE — Traffic Explorer</option>
                <option value="/respond/incidents">RESPOND — Incident Cases</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5 text-xs font-mono">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.showDemoNotices}
                onChange={(e) => setPrefs((p) => ({ ...p, showDemoNotices: e.target.checked }))}
              />
              <span>Show explicit DEMO DATA provenance indicators (recommended)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.desktopNotifications}
                onChange={(e) => setPrefs((p) => ({ ...p, desktopNotifications: e.target.checked }))}
              />
              <span>Enable browser notification preference (source pending Phase 13)</span>
            </label>
          </div>

          <Button type="submit" size="sm">Save Local Preferences</Button>
          {notice && <p className="text-xs font-mono text-cs-mint">{notice}</p>}
        </form>

        <section className="lg:col-span-5 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-5 space-y-3 text-xs font-mono">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground font-sans">
            Application Configuration Status
          </h2>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Application</span>
              <span className="text-foreground">CYBERSHIELD AI 2.0</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Brand Theme</span>
              <span className="text-cs-electric">Midnight Navy / Blue / Red (Locked)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Backend API</span>
              <span className="text-cs-amber">Not Connected (Phase 9)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Database</span>
              <span className="text-cs-amber">Not Connected (Phase 10)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">ML Engine</span>
              <span className="text-cs-amber">Rule-Based Baseline (Phase 12)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Secrets / Keys</span>
              <span className="text-cs-mint">None stored in frontend</span>
            </div>
          </div>
        </section>
      </div>
    </SocPageFrame>
  );
}
