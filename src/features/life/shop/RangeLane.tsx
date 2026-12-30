import { useState } from "react";
import { getWeapon } from "@/engine";
import { laneFor } from "./shopViewModel";
import { LANE, MAX_CARRIED_GUNS, sightPicture } from "@/engine/skirmish/lane";
import type { ShopController } from "../useShop";

export function GunCut({ shop, itemId }: { shop: ShopController; itemId: string }) {
  const lane = laneFor(shop, itemId);
  if (!lane) return null;
  return !lane.carries ? (
    <p className="text-sm text-amber">
      Stays in your bag. Your current {MAX_CARRIED_GUNS} guns take priority in a fight.
    </p>
  ) : lane.displaced ? (
    <p className="text-sm text-amber">
      Takes the place of your {getWeapon(lane.displaced.itemId).name} in a fight. You keep both.
    </p>
  ) : (
    <p className="text-sm text-success">Makes your combat loadout.</p>
  );
}

export function RangeLane({ shop, itemId }: { shop: ShopController; itemId: string }) {
  const [metres, setMetres] = useState(LANE[2]!);
  const [screen, setScreen] = useState(true);
  const [chosen, setChosen] = useState("");
  const lane = laneFor(shop, itemId);
  const factors = shop.attackWith?.(itemId);
  if (!lane || !shop.kit || !factors)
    return <p>There’s no live combat comparison for this one. See the book ranges below.</p>;
  const { offer, carried } = lane;
  const yours = carried.find((g) => g.id === chosen) ?? carried[0];
  const score = (g: typeof offer) => {
    const odds = sightPicture(shop.kit!, g, metres, screen);
    return (
      <div className="counter-reading" key={g.id}>
        <div>
          <span>{getWeapon(g.itemId).name}</span>
          <strong>{odds ? odds.percent + "%" : "Out of range"}</strong>
        </div>
        <span className="counter-track">
          <span style={{ width: (odds?.percent ?? 0) + "%" }} />
        </span>
        {odds && (
          <span className="text-xs text-text-muted">
            {odds.parts.map((p) => `${p.label} ${p.tenths > 0 ? "+" : ""}${p.tenths}`).join(" · ")}{" "}
            (tenths)
          </span>
        )}
      </div>
    );
  };
  return (
    <section className="counter-range">
      <div className="counter-lane">
        <svg viewBox="0 0 480 108" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
          <rect width="480" height="108" fill="#14131e" />
          {[-1, 1].map((s) => (
            <g key={s} transform={`translate(240,54) scale(${s},1)`}>
              <path fill="#232335" d="M72 -20L240 -54V54L72 20Z" />
              <path
                fill="none"
                stroke="#8784a5"
                d="M72 20L240 54M72 -20L240 -54M32 20L90 54M72 -20V20M143 -34V34M205 -49V49"
              />
              <path
                stroke="#5fe6ff"
                strokeWidth="2"
                d="M95 -18L133 -24M154 -27L194 -34M215 -37L240 -41"
              />
              <path stroke="#cb8b36" d="M78 15L240 44" />
            </g>
          ))}
          <g transform={`translate(240 55) scale(${1.18 - metres / 60})`}>
            <path d="M0 -70V-29" stroke="#a9aabc" strokeWidth="3" />
            <path fill="#d0cdbd" d="M-20 -35H20V35H-20Z" />
            {[16, 11, 6].map((r) => (
              <circle key={r} r={r} fill="none" stroke="#282530" />
            ))}
            <circle r={4} fill="#eb4034" />
            {screen && (
              <g transform="translate(-42 5)">
                <rect width="84" height="54" fill="#206c77" stroke="#0c232a" strokeWidth="3" />
                <path stroke="#ffbd45" strokeWidth="4" d="M2 4H82" />
                <path fill="#f4e7d9" d="M6 10h16v21H6z" />
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <path key={i} d={`M29 ${11 + i * 5}h41`} stroke="#dbd7c6" />
                ))}
              </g>
            )}
          </g>
          <path stroke="#ff8c7c" d="M209 55h19m24 0h19M240 24v19m0 24v19" />
        </svg>
        <strong>{metres} m</strong>
      </div>
      <div className="counter-picks" role="group" aria-label="Target distance">
        {LANE.map((n) => (
          <button type="button" key={n} aria-pressed={n === metres} onClick={() => setMetres(n)}>
            {n} m
          </button>
        ))}
      </div>
      <div className="counter-picks" role="group" aria-label="Target cover">
        <button type="button" aria-pressed={!screen} onClick={() => setScreen(false)}>
          Open lane
        </button>
        <button type="button" aria-pressed={screen} onClick={() => setScreen(true)}>
          Half cover
        </button>
      </div>
      <p className="text-sm">
        {factors.statLabel} {factors.statValue} + {factors.skillLabel} {factors.skillValue} ·
        Stationary, first shot
      </p>
      <div aria-live="polite" className="space-y-3">
        {score(offer)}
        {yours ? (
          score(yours)
        ) : (
          <p className="text-sm">You don’t carry another gun to try alongside it.</p>
        )}
      </div>
      {yours && carried.length > 1 && (
        <label className="flex flex-wrap gap-2 items-center text-sm">
          Your gun
          <select
            className="bg-background min-h-11 px-2 max-w-full border border-hairline"
            value={yours.id}
            onChange={(e) => setChosen(e.target.value)}
          >
            {carried.map((g, n) => (
              <option key={g.id} value={g.id}>
                {n + 1} · {getWeapon(g.itemId).name}
              </option>
            ))}
          </select>
        </label>
      )}
      <GunCut shop={shop} itemId={itemId} />
      <p className="text-xs text-text-muted">
        Full magazines on the lane. No shot rolled. No time or ammunition spent.
      </p>
    </section>
  );
}
