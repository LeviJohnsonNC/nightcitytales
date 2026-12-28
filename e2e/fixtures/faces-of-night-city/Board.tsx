/** Likeness comparison only, no guest invitation or encounter. The guest and
 * fight drawings come from the same lookups as their respective stages. */
import { useEffect, useRef } from "react";
import { stableKey } from "@/engine/mission";
import { callersOf } from "@/features/campaign/homeGuests";
import { dressed } from "@/features/home/friends";
import { faceOnFile } from "@/features/life/hud/PeopleStrip";
import { faceOfContact } from "@/features/life/alsoHere";
import { pilotPerson } from "@/features/life/scenePilot";
import { portraitOfContact } from "@/features/life/scenePortrait";
import { FacePlate } from "@/features/cast/FacePlate";
import { appearances } from "@/features/play/people/appearance";
import { BUILT } from "@/features/play/people/figureParts";
import { Body } from "@/features/skirmish/figures/body";
import { Studio } from "@/features/skirmish/figures/studio";
import { figureOf, type Part } from "@/features/skirmish/skirmishCast";
import type { CampaignNpc } from "@/lib/backend";
import { fixers, ripperdocs } from "./contacts";

const contacts = new URLSearchParams(window.location.search).has("contacts");
const people = contacts
  ? [...Object.values(fixers), ...Object.values(ripperdocs)].map(([, , name]) => ["", name])
  : [
      ["g6", "gio"],
      ["g6", "tavi"],
      ["g6", "lenora"],
      ["t10", "merle"],
      ["t10", "olin"],
      ["t10", "winnie"],
      ["t10", "zuzu"],
      ["t9", "harlan"],
      ["t9", "inez"],
      ["t9", "ayu"],
      ["", "Kit Mwangi"],
      ["", "Ilsa Bräun"],
    ];

const board = people.map(([at, who]) => {
  const primary = pilotPerson(at!, who!);
  const name = primary?.name ?? who!;
  const key = primary ? who! : stableKey(name);
  const contact: CampaignNpc = {
    id: key,
    campaign_id: "local",
    created_at: "",
    updated_at: "",
    location: at ?? null,
    notes: null,
    name,
    npc_id: key,
    status: "alive",
    disposition: 1,
    data: primary
      ? { met: { was: { at: at!, who: key }, is: primary.role, day: 1 } }
      : {
          role: Object.values(ripperdocs).some(([, , n]) => n === name) ? "ripperdoc" : "fixer",
          dossier: { wants: "-", fear: "-", secret: "-", breakingPoint: "-" },
        },
  };
  const first = portraitOfContact("local", contact)!;
  const second = portraitOfContact("local", contact, 2)!;
  const guest = dressed(callersOf([contact]))[0]!;
  const encounter = {
    id: "local",
    state: { combatants: { friend: { id: "friend", name, side: "neutral", isPlayer: false } } },
    data: { friend: { key } },
  } as unknown as Parameters<typeof appearances>[0];
  const fight = appearances(encounter).get("friend")!;
  return {
    name,
    first,
    paintings: contacts
      ? [first, second, portraitOfContact("local", contact, 3)!]
      : [first, second],
    guest,
    fight,
    phone: faceOnFile({ name, face: faceOfContact("local", contact) })?.src,
  };
});
async function draw(studio: Studio, canvas: HTMLCanvasElement, look: Part["look"], turn: number) {
  const { body, head } = figureOf(look, null);
  await studio.load([body, head]);
  const actor = new Body(
    { x: 0, y: 0 },
    -Math.PI / 4 + turn,
    BUILT[body]!,
    "runner",
    null,
    look.size,
  );
  actor.mode = "ready";
  actor.settle();
  const piece = studio
    .draw(
      [
        {
          id: "test",
          parts: [
            { part: body, colors: look.colors },
            { part: head, colors: { ...look.colors, ...look.hat } },
          ],
          bones: actor.bones,
          rest: actor.rest,
          heading: actor.heading,
          size: actor.size,
          low: [0.94, 0.94, 1.02],
          high: [1.15, 1.12, 1.12],
        },
      ],
      canvas.height / 1.3,
    )
    .get("test")!;
  const k = 1 / studio.scale;
  canvas
    .getContext("2d")!
    .drawImage(
      studio.canvas,
      piece.x,
      piece.y,
      piece.width,
      piece.height,
      canvas.width * 0.5 - piece.footX * k,
      canvas.height * 1.45 - piece.footY * k,
      piece.width * k,
      piece.height * k,
    );
}
export function SceneReview() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = root.current!;
    let gone = false;
    async function render() {
      const studio = new Studio(1024, 1024);
      try {
        const cells = node.querySelectorAll("canvas");
        for (const [i, row] of board.entries()) {
          if (gone) return;
          await draw(studio, cells[i * 2]!, row.guest.dweller.look, 0.24);
          await draw(studio, cells[i * 2 + 1]!, row.fight, -0.24);
        }
        await Promise.all(Array.from(node.querySelectorAll("img"), (im) => im.decode()));
        if (!gone) node.dataset["ready"] = "true";
      } finally {
        studio.dispose();
      }
    }
    void render();
    return () => {
      gone = true;
    };
  }, []);
  return (
    <div
      ref={root}
      id="references"
      style={{
        width: contacts ? 1474 : 1240,
        background: "#0c1016",
        padding: 22,
        display: "grid",
        gridTemplateColumns:
          "178px repeat(" + (contacts ? 3 : 2) + ", 228px) 100px 100px 145px 145px",
        alignItems: "center",
        gap: "6px",
        color: "#f4f1e7",
        font: "18px system-ui",
      }}
    >
      {[
        "NIGHT CITY",
        "Life · primary",
        ...(contacts ? ["Life · second", "Life · third"] : ["Life · alternate"]),
        "Contact",
        "Guest",
        "Home model",
        "Fight model",
      ].map((s) => (
        <strong key={s} style={{ color: "#96ded9", font: "bold 16px monospace", paddingBlock: 12 }}>
          {s}
        </strong>
      ))}
      {board.map(({ name, first, paintings, guest, phone }) => (
        <div key={name} style={{ display: "contents" }}>
          <div>
            {name}
            <div style={{ font: "14px monospace", color: "#b4bac5" }}>{first.role}</div>
          </div>
          {paintings.map((p) => (
            <img
              key={p.artwork.src}
              style={{ width: 228, height: 152, objectPosition: "center 16%", objectFit: "cover" }}
              src={p.artwork.src}
              alt=""
            />
          ))}
          {[phone, guest.face].map((src, i) => (
            <div key={i} style={{ width: 96, height: 96 }}>
              <FacePlate src={src} name={name} className="size-full rounded-lg" />
            </div>
          ))}
          {[0, 1].map((i) => (
            <canvas
              style={{ background: "#202832", width: 145, height: 152 }}
              width={290}
              height={304}
              key={i}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
