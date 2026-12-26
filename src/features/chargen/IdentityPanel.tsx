import { AppearanceButton } from "@/features/likeness/AppearanceButton";
import { editorModel } from "@/features/likeness/profile";
import { useState } from "react";
import rolesData from "@/data/rules/roles.json";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useChargenStore, type ChargenState } from "./store";
import { suggestHandles } from "./handleSuggestions";
import { fixerShortName } from "./interview";
import "./interview.css";

const ROLE_NAMES = rolesData.roles as unknown as Record<string, { name: string }>;

export function IdentityPanel({ state }: { state: ChargenState }) {
  const patch = useChargenStore((s) => s.patch);

  const [handles, setHandles] = useState<string[]>([]);
  const [naming, setNaming] = useState(false);
  const [namingError, setNamingError] = useState<string | null>(null);
  const fixer = state.castPlan?.picks.fixer ?? null;

  async function askForHandles() {
    setNaming(true);
    setNamingError(null);
    try {
      const roleName = state.roleId ? ROLE_NAMES[state.roleId]?.name : undefined;
      const next = await suggestHandles(state, roleName);
      if (!next.length) throw new Error("No names came back. Ask again.");
      setHandles(next);
    } catch (e) {
      setNamingError(e instanceof Error ? e.message : "Could not think of a name right now.");
    } finally {
      setNaming(false);
    }
  }

  return (
    // Two short answers do not need a page's width. Beside them, on a wide page,
    // is the name the way it will be read, since that is what is being chosen.
    <div className="grid gap-6 lg:grid-cols-[minmax(0,32rem)_minmax(0,1fr)] lg:gap-8">
      <div className="grid content-start gap-4 sm:grid-cols-2 lg:grid-cols-1 lg:gap-6">
        <div className="space-y-2">
          <Label htmlFor="chargen-name">Name (required)</Label>
          <Input
            id="chargen-name"
            value={state.name}
            onChange={(e) => patch({ name: e.target.value })}
            placeholder="Legal name"
            className="lg:h-12 lg:text-lg"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="chargen-handle">Handle (required)</Label>
          <Input
            id="chargen-handle"
            value={state.handle}
            onChange={(e) => patch({ handle: e.target.value })}
            placeholder="Street name"
            className="lg:h-12 lg:text-lg"
          />
          <p className="font-mono text-xs uppercase tracking-[0.15em] text-text-dim">
            This is what the GM will call you
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={!state.roleId || naming}
              onClick={askForHandles}
            >
              {naming
                ? "Thinking of names…"
                : handles.length
                  ? "Ask again"
                  : `Ask ${fixer ? fixerShortName(fixer) : "your fixer"} for a handle`}
            </Button>
            {handles.map((handle) => (
              <button
                key={handle}
                type="button"
                aria-pressed={state.handle === handle}
                onClick={() => patch({ handle })}
                className={`cg-say border px-3 py-1 font-mono text-xs tracking-[0.1em] transition-colors duration-200 ${
                  state.handle === handle
                    ? "border-ember bg-ember/15 text-text"
                    : "border-hairline text-text-muted hover:border-ember/60"
                }`}
              >
                {handle}
              </button>
            ))}
          </div>
          {namingError && <p className="text-sm text-danger">{namingError}</p>}
        </div>
        <div className="space-y-2 sm:col-span-2 lg:col-span-1">
          <AppearanceButton
            model={editorModel(state)}
            action="Use this look"
            label="Customize appearance"
            onSave={({ traits, description }) =>
              patch({ likeness: traits, selfDescription: description })
            }
          />
          <p className="text-sm text-text-muted">See how you’ll look in a fight and at home.</p>
        </div>
      </div>

      <div
        aria-hidden
        className="hidden min-h-[18rem] min-w-0 flex-col justify-center gap-3 border border-hairline bg-surface/60 p-10 lg:flex"
      >
        <p
          key={state.handle.trim()}
          className="cg-glitch break-words font-display text-5xl font-bold uppercase leading-none tracking-tight xl:text-7xl"
        >
          {state.handle.trim() || "Unknown"}
        </p>
        <p className="break-words text-xl text-text-muted">
          {[state.name.trim(), state.roleId ? ROLE_NAMES[state.roleId]?.name : null]
            .filter(Boolean)
            .join(" · ") || "No name on file"}
        </p>
      </div>
    </div>
  );
}
