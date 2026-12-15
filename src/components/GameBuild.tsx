import { useState } from "react";
import { gameRevision } from "@/lib/gameRevision";

export function GameBuild() {
  const [server, setServer] = useState("");
  return (
    <details
      className="text-xs text-muted-foreground"
      onToggle={async (event) => {
        if (!event.currentTarget.open) return;
        setServer("");
        try {
          const response = await fetch("/api/game-revision", { cache: "no-store" });
          const id = response.ok && (await response.json()).revision;
          setServer(typeof id === "string" && /^[a-f0-9]{16}$/.test(id) ? id : "Unavailable");
        } catch {
          setServer("Unavailable");
        }
      }}
    >
      <summary className="cursor-pointer py-2">Game build</summary>
      <p className="font-mono">Client · {gameRevision ?? "Unavailable"}</p>
      <p className="font-mono" role="status">
        Server · {server || "Checking…"}
      </p>
    </details>
  );
}
