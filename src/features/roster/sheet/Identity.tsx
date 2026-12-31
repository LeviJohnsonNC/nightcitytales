import { lazy, Suspense, type ReactNode } from "react";
import { ArrowLeftRight, Box } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { RoleAbilityTrigger } from "@/features/chargen/RoleAbilityModal";
import { ROLE_ICON } from "@/features/skirmish/skirmishIcons";
import { RosterPortrait } from "../RosterPortrait";
import type { SheetFile } from "./living";

const Today = lazy(() => import("./Today"));

/** The photograph stays theirs. The player can compare it with the actual
 * figure from this adventure, including its chrome and lasting injuries. */
export function Identity({
  file,
  back,
  actions,
  status,
  children,
  switchView,
}: {
  file: SheetFile;
  back: ReactNode;
  actions?: ReactNode;
  status?: ReactNode;
  children: ReactNode;
  switchView?: () => void;
}) {
  const { live, build, role, data } = file;
  const { name, handle, roleAbility } = build;
  const RoleIcon = ROLE_ICON[data.character.role as keyof typeof ROLE_ICON];
  const jobs = live?.tally.jobsFinished ?? 0;
  const caption =
    !live && switchView ? (
      "Saved character"
    ) : (
      <>
        Day {String(live?.campaign.day ?? 1).padStart(2, "0")} <i>/</i> {jobs}{" "}
        {jobs === 1 ? "job" : "jobs"}
      </>
    );
  return (
    <header className="cs-identity" data-hurt={!!live?.injury}>
      <div className="cs-photo">
        <RosterPortrait key={data.character.id} entry={data.character} hero />
      </div>
      <div className="cs-actions">
        {back}
        {live && (
          <Dialog>
            <DialogTrigger className="cs-today">
              <Box aria-hidden /> In person
            </DialogTrigger>
            <DialogContent className="pc-fit cs-now">
              <header>
                <DialogTitle>
                  {name} <span>/ In person</span>
                </DialogTitle>
                <DialogDescription>
                  Compare gear, chrome and injuries. Drag to turn.
                </DialogDescription>
              </header>
              <Suspense fallback={<p role="status">Loading figure…</p>}>
                <Today file={file} live={live} />
              </Suspense>
            </DialogContent>
          </Dialog>
        )}
        {actions}
      </div>
      <div className="cs-intro">
        {status ??
          (switchView ? (
            <button
              className="cs-day"
              type="button"
              title={live ? "View saved character" : "View current adventure"}
              onClick={switchView}
            >
              {caption}
              <ArrowLeftRight aria-hidden />
              <span className="sr-only">
                {live ? "View saved character" : "View current adventure"}
              </span>
            </button>
          ) : (
            <div className="cs-day">{caption}</div>
          ))}
        {handle && handle !== name && <div className="cs-handle">“{handle}”</div>}
        <h1
          data-size={
            name.length > 15
              ? "long"
              : name.length > 8
                ? "medium"
                : name.length > 5
                  ? "short"
                  : undefined
          }
        >
          {name}
        </h1>
        <RoleAbilityTrigger roleId={build.roleId} className="cs-role">
          <span>
            {RoleIcon && <RoleIcon aria-hidden />}
            {role}
          </span>
          {roleAbility && (
            <>
              <i aria-hidden>/</i>
              <b>
                {roleAbility.name} &nbsp; Rank {roleAbility.rank}
              </b>
            </>
          )}
        </RoleAbilityTrigger>
        {children}
      </div>
    </header>
  );
}
