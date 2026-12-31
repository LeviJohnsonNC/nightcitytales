/**
 * Make the card, look at it, keep it.
 *
 * A button that opens the card in a dialog: a picture, a choice of shape, and
 * two ways out of the app with it — save it, or hand it to the phone's own share
 * sheet where there is one. It is made HERE, on this device, from this player's
 * own data, and posted only if they choose: nothing is uploaded, and there is no
 * public page behind it.
 *
 * The card is drawn once per shape the player looks at (the pictures are loaded
 * once and kept), and the object URLs it makes are let go when the dialog
 * closes or the shape changes, so a long visit does not hold a pile of PNGs.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Download, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { downloadPortrait, portraitUrl } from "@/lib/backend";
import { loadRapAssets, renderRapSheetBlob } from "./rapSheetAssets";
import type { RapAssets } from "./rapSheetCanvas";
import { RAP_FORMATS, rapSheet, type RapFormat, type RapSheetSource } from "./rapSheetModel";

type Made = { format: RapFormat; blob: Blob; url: string };

/**
 * The portrait's bytes. The authenticated storage client first, since it goes
 * through the same API path as every other call the app makes; the signed URL
 * as a second try, which needs the storage host to allow this origin. Null when
 * neither works, and the card is made without a picture rather than not at all.
 */
async function portraitBytes(path: string): Promise<Blob | null> {
  try {
    return await downloadPortrait(path);
  } catch {
    try {
      const response = await fetch(await portraitUrl(path), { mode: "cors" });
      return response.ok ? await response.blob() : null;
    } catch {
      return null;
    }
  }
}

function canShareFiles(blob: Blob, filename: string): boolean {
  try {
    if (typeof navigator === "undefined" || typeof navigator.canShare !== "function") return false;
    return navigator.canShare({ files: [new File([blob], filename, { type: "image/png" })] });
  } catch {
    return false;
  }
}

export function RapSheetButton({
  source,
  label = "Rap sheet",
  variant = "outline",
  size,
  icon = true,
  className,
}: {
  source: RapSheetSource;
  label?: ReactNode;
  variant?: "outline" | "ghost" | "default";
  size?: "sm" | "default";
  icon?: boolean;
  className?: string;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant={variant} size={size ?? "default"} className={className}>
          {icon && <Share2 className="mr-2 size-4" aria-hidden />}
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[94vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Rap sheet · {rapSheet(source).handle}</DialogTitle>
          <DialogDescription>
            Made on this device. The image stays here unless you share it.
          </DialogDescription>
        </DialogHeader>

        <RapSheetMaker source={source} />
      </DialogContent>
    </Dialog>
  );
}

/** Only mounted while the tab or the dialog is visible. */
export function RapSheetMaker({
  source,
  inline = false,
}: {
  source: RapSheetSource;
  inline?: boolean;
}) {
  const [format, setFormat] = useState<RapFormat>("post");
  const [made, setMade] = useState<Made | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const assets = useRef<Promise<RapAssets> | null>(null);

  const sheet = rapSheet(source);
  const portraitPath = source.portraitPath;

  useEffect(() => {
    assets.current = null;
  }, [source.id, portraitPath]);

  useEffect(() => {
    let cancelled = false;
    let url: string | undefined;
    setBusy(true);
    setError(null);
    setMade(null);
    (async () => {
      try {
        assets.current ??= (async () =>
          loadRapAssets({
            portrait: portraitPath ? await portraitBytes(portraitPath) : null,
            faceUrls: sheet.associates.flatMap((a) => (a.image ? [a.image] : [])),
          }))();
        const images = await assets.current;
        if (cancelled) return;
        const blob = await renderRapSheetBlob(sheet, images, format);
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setMade({ format, blob, url });
      } catch (e) {
        if (!cancelled) {
          assets.current = null;
          setError((e as Error).message || "The card could not be made.");
        }
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
    // Refresh on a new file or shape, not every render of the same character.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [format, source.id, portraitPath]);

  const save = () => {
    if (!made) return;
    const a = document.createElement("a");
    a.href = made.url;
    a.download = sheet.filename;
    a.click();
  };

  const share = async () => {
    if (!made) return;
    try {
      await navigator.share({
        files: [new File([made.blob], sheet.filename, { type: "image/png" })],
        title: `${sheet.handle} · Night City Tales`,
      });
    } catch {
      // Closing the share sheet is a cancel, not a failure.
    }
  };

  const spec = RAP_FORMATS[format];
  const sharable = made ? canShareFiles(made.blob, sheet.filename) : false;

  return (
    <div className={inline ? "cs-studio" : "space-y-4"}>
      <div className="flex gap-2" role="group" aria-label="Shape">
        {(Object.keys(RAP_FORMATS) as RapFormat[]).map((f) => (
          <Button
            key={f}
            type="button"
            size="sm"
            variant={f === format ? "default" : "outline"}
            aria-pressed={f === format}
            onClick={() => setFormat(f)}
          >
            {inline && (
              <i
                aria-hidden
                style={{ aspectRatio: `${RAP_FORMATS[f].width}/${RAP_FORMATS[f].height}` }}
              />
            )}
            <span>
              {RAP_FORMATS[f].label}
              {inline && (
                <small>
                  {RAP_FORMATS[f].width} × {RAP_FORMATS[f].height} px
                </small>
              )}
            </span>
          </Button>
        ))}
      </div>

      <div
        className={
          inline
            ? "cs-proof"
            : "relative mx-auto flex w-full items-center justify-center border border-hairline bg-black/40"
        }
        style={
          inline ? undefined : { aspectRatio: `${spec.width} / ${spec.height}`, maxHeight: "62vh" }
        }
        aria-busy={busy}
      >
        {made && made.format === format ? (
          <img
            src={made.url}
            alt={`${sheet.handle}'s rap sheet`}
            className="size-full object-contain"
            data-testid="rapsheet-preview"
          />
        ) : (
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-text-dim">
            {busy ? "Pulling the file…" : ""}
          </p>
        )}
      </div>
      <div className={inline ? "cs-save" : "flex flex-wrap gap-2"}>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button onClick={save} disabled={!made || busy}>
          {inline && <Download aria-hidden />}
          Save image
        </Button>
        {sharable && (
          <Button variant="outline" onClick={share} disabled={busy}>
            {inline && <Share2 aria-hidden />}
            Share…
          </Button>
        )}
      </div>
    </div>
  );
}
