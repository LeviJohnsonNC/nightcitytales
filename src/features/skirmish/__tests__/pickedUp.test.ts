import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { seededRng } from "@/engine";
import { startSkirmish } from "@/engine/skirmish";
import type { SkirmishSound } from "../sound/skirmishSound";
import { useSkirmish, type Controller, type Turned } from "../useSkirmish";

vi.mock("@/assets/neon-storm-front.mp3.asset.json", () => ({ default: { url: "music.mp3" } }));

const quiet = { play: () => {} } as unknown as SkirmishSound;

describe("a saved fight, opened again", () => {
  it("goes on when only whoever came along has anything left to do", () => {
    const begun = startSkirmish("hold", seededRng(11));
    const state = { ...begun, actions: 0, mate: { ...begun.mate!, actions: 1 } };
    const turned: Turned[] = [];
    let game!: Controller;
    const Board = () => {
      game = useSkirmish(
        () => ({ state, rng: seededRng(1) }),
        quiet,
        (t) => turned.push(t),
      );
      return null;
    };
    renderToString(createElement(Board));
    expect(game.state.lent?.id).toBe(state.mate.id);
    void game.act({ kind: "watch" });
    expect(turned).toHaveLength(1);
    // What is saved is the fight as it is, and never with one of them standing in for the other.
    expect(turned[0]!.state.lent).toBeFalsy();
    expect(turned[0]!.state.fighters["you"]!.role).toBe(begun.fighters["you"]!.role);
  });
});
