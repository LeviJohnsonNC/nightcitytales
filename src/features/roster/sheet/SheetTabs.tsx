import { lazy, Suspense, useLayoutEffect, useRef, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { DialogClose } from "@/components/ui/dialog";
import { X } from "lucide-react";
import { RapSheetMaker } from "@/features/rapsheet/RapSheetButton";
import { sourceFromCharacter } from "@/features/rapsheet/rapSheetModel";
import { pinnedSkills, PIN_LIMIT } from "./saved";
import type { SheetFile } from "./living";
import { Overview } from "./Overview";
import { Skills } from "./Skills";
import { Gear } from "./Gear";
import { Lifepath } from "./Lifepath";

const Cyberware = lazy(() => import("./Cyberware"));
const RolePanel = lazy(() => import("./roles/RolePanel"));
const roleTabs: Record<string, string> = {
  netrunner: "Cyberdeck",
  fixer: "Network",
  rockerboy: "Gigs",
  media: "Stories",
  lawman: "Service",
  nomad: "Garage",
  solo: "Armory",
  medtech: "Medkit",
  tech: "Workshop",
};
// Radix uses each value as part of the tab and panel IDs.
const tabs = ["Overview", "Role", "Skills", "Gear", "Cyberware", "Lifepath", "RapSheet"] as const;
type Tab = (typeof tabs)[number];

function readPins(key: string) {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (Array.isArray(saved) && saved.every((p) => typeof p === "string")) return saved as string[];
  } catch {
    /* Storage is optional. */
  }
  return undefined;
}

export function SheetTabs({
  file,
  userId,
  inPlay = false,
}: {
  file: SheetFile;
  userId: string;
  inPlay?: boolean;
}) {
  const [page, setPage] = useState<{ tab: Tab; target: string | undefined }>();
  const roleTab = roleTabs[file.data.character.role];
  const key = `nct.pins.${userId}.${file.data.character.id}`;
  const [keys, setKeys] = useState(() => readPins(key));
  const pinned = pinnedSkills(file.skills, keys);
  function toggle(id: string) {
    const current = pinned.map((s) => s.key);
    const next = current.includes(id)
      ? current.filter((k) => k !== id)
      : [id, ...current].slice(0, PIN_LIMIT);
    setKeys(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* Keep pins for this visit. */
    }
  }
  const list = useRef<HTMLDivElement>(null);
  function show(tab: Tab, target?: string) {
    setPage({ tab, target });
  }
  // Wait for the selection to commit before focusing the tab. With automatic
  // activation a premature focus reopens it without the Overview shortcut.
  useLayoutEffect(() => {
    const strip = list.current;
    if (!strip || !page) return;
    const trigger = strip.querySelector<HTMLButtonElement>('[aria-selected="true"]');
    trigger?.focus({ preventScroll: true });
    trigger?.scrollIntoView({ inline: "nearest", block: "nearest" });
    strip.closest(".cs-pages")?.scrollIntoView({ block: "start" });
  }, [page]);
  return (
    <Tabs.Root
      className="cs-pages"
      value={page?.tab ?? "Overview"}
      onValueChange={(value) => show(value as Tab)}
    >
      <div className="cs-nav">
        <Tabs.List className="cs-tabs" ref={list} aria-label="Character sheet">
          {tabs.map((tab) =>
            tab === "Role" && !roleTab ? null : (
              <Tabs.Trigger key={tab} value={tab}>
                {tab === "Role" ? roleTab : tab === "RapSheet" ? "Rap sheet" : tab}
              </Tabs.Trigger>
            ),
          )}
        </Tabs.List>
        {inPlay && (
          <DialogClose aria-label="Close character sheet" className="cs-close-sheet">
            <X aria-hidden />
          </DialogClose>
        )}
      </div>
      <Tabs.Content value="Overview">
        <Overview
          file={file}
          pinned={pinned}
          skills={(id) => show("Skills", id)}
          gear={(id) => show("Gear", id)}
          lifepath={() => show("Lifepath")}
          cyberware={(id) => show("Cyberware", id)}
        />
      </Tabs.Content>
      <Tabs.Content value="Role">
        <Suspense fallback={<p role="status">Opening {roleTab}…</p>}>
          <RolePanel file={file} />
        </Suspense>
      </Tabs.Content>
      <Tabs.Content value="Skills">
        <Skills inPlay={inPlay} file={file} pins={pinned} toggle={toggle} initial={page?.target} />
      </Tabs.Content>
      <Tabs.Content value="Gear">
        <Gear file={file} initial={page?.target} />
      </Tabs.Content>
      <Tabs.Content value="Cyberware">
        <Suspense fallback={<p role="status">Opening scanner…</p>}>
          <Cyberware file={file} initial={page?.target} />
        </Suspense>
      </Tabs.Content>
      <Tabs.Content value="Lifepath">
        <Lifepath file={file} />
      </Tabs.Content>
      <Tabs.Content value="RapSheet">
        <div className="cs-rap">
          <h2 className="cs-section">Rap sheet</h2>
          <p>Made on this device. The image stays here unless you share it.</p>
          <RapSheetMaker source={file.live?.source ?? sourceFromCharacter(file.data)} inline />
        </div>
      </Tabs.Content>
    </Tabs.Root>
  );
}
