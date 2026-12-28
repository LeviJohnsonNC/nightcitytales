import { mountFrame } from "../mounts";
import { remainingBodySp } from "@/engine/skirmish/enlist";
import { BONES, type Bones } from "@/features/play/people/bones";
import { type V, dot } from "@/features/play/people/frames";
import { turnBy } from "@/features/skirmish/figures/body";
import type { Sitter, Dressed } from "@/features/skirmish/figures/studio";
import type { Look } from "@/features/skirmish/skirmishCast";
import { bind, handPlanes, smooth, supporting } from "./hands";
import { design, type Design } from "./design";
import { library, sheets, type GL, type Mode } from "./library";
import { finishOf } from "./machinery";
import { detailFile, heldSurface, isMachine } from "./packs";

export type LightView = { to: V; right: V; up: V; key: V; side?: number; t?: number };
function transforms(out: Float32Array, rest: Bones, pose: Bones, heading: number, first = 0) {
  const turn = turnBy(heading);
  for (let i = first; i < BONES.length; i++) {
    const bone = BONES[i]!;
    const r = rest[bone],
      f = pose[bone];
    const s = 1 / dot(r.x, r.x);
    const x = turn(f.x),
      y = turn(f.y),
      z = turn(f.z),
      o = turn(f.o);
    const b = i * 16;
    for (let j = 0; j < 3; j++) {
      const row = b + j;
      for (let k = 0; k < 3; k++)
        out[row + k * 4] = s * (x[j]! * r.x[k]! + y[j]! * r.y[k]! + z[j]! * r.z[k]!);
      out[row + 12] = o[j]! - out[row]! * r.o[0] - out[row + 4]! * r.o[1] - out[row + 8]! * r.o[2];
    }
    out[b + 15] = 1;
  }
}

const GRIP = BONES.indexOf("grip");
const GRIP_MATRIX = "skin[" + GRIP + "]";
const LONG = new Set(["held-rifle", "held-shotgun", "held-sniper", "held-rail", "held-launcher"]);
const CLOSED = new Float32Array(8);
const DARK = [0, 0, 0, 0];
const materials = Object.entries(sheets);
const HARDWARE_SLOT = 7 + materials.findIndex(([name]) => name === "hardware");

/** Draw the new surfaces in the same depth, stencil and lighting pass
 * as the remaining armor, devices, weapons and non-human subjects. */
export class Models {
  private ready = false;
  private warned = false;
  private bank?: ReturnType<typeof library>;
  private readonly skin = new Float32Array(BONES.length * 16);
  private mode: Mode = "board";
  // Remember only bounded file ids for context restoration. A player can
  // edit their clothing or color hundreds of times in a single preview.
  private readonly images = new Set<string>();
  private readonly packs = new Set<string>();
  constructor(private readonly gl: GL) {}
  async load(looks: Iterable<Look>, mode: Mode = "board", parts: readonly string[] = []) {
    this.mode = mode;
    const models = Array.from(looks, design);
    const plates = new Set(models.map((l) => l.plate));
    const cloth = new Set<string>(models.map((l) => l.cloth));
    if (models.some((l) => l.trousers !== "cargo")) cloth.add("tailored");
    if (models.some((l) => l.utility)) cloth.add("utility");
    if (models.some((l) => l.hard)) cloth.add("ballistic");
    for (const model of models) if (model.armor) cloth.add(model.armor.sheet);
    if (models.some((l) => l.limbs[2] || l.limbs[3])) cloth.add("titanium");
    if (models.some((l) => l.f.ink === "sleeves")) cloth.add("ink");
    const machines = new Set(parts.filter(isMachine).map(detailFile));
    if (!plates.size && !machines.size) return;
    const images = new Set<string>(
      plates.size ? [...Object.values(sheets), ...plates, ...cloth] : [],
    );
    if (!plates.has("vex")) images.delete("crown");
    if (!models.some((m) => m.f.beard !== "none" && m.plate !== "vex")) images.delete("whiskers");
    const packs = new Set<string>(plates.size ? ["board"] : []);
    if (mode !== "room") {
      for (const model of models) for (const part of model.parts) packs.add(detailFile(part));
      for (const part of parts)
        if (part.startsWith("held-")) packs.add(detailFile(heldSurface(part)));
    }
    // Keep the two fallbacks independent if a remote file is absent.
    const [people, rigs] = await Promise.all([
      packs.size ? this.fetch(images, packs) : undefined,
      machines.size ? this.fetch(new Set(["hardware"]), machines) : undefined,
    ]);
    const loaded = people ?? rigs;
    if (mode === "portrait" && loaded) {
      if (rigs) {
        images.add("hardware");
        for (const machine of machines) packs.add(machine);
      }
      return () => {
        loaded.select(images, packs);
        this.images.clear();
        this.packs.clear();
        for (const id of images) this.images.add(id);
        for (const id of packs) this.packs.add(id);
      };
    }
    return undefined;
  }
  private async fetch(images: Set<string>, packs: Set<string>) {
    try {
      const bank = library(this.gl);
      await bank.load(images, packs, this.mode);
      if (this.gl.isContextLost()) return;
      this.bank = bank;
      this.ready = true;
      for (const id of images) this.images.add(id);
      for (const id of packs) this.packs.add(id);
      return bank;
    } catch (error) {
      // The previous .fig parts are loaded alongside this bank so an
      // unavailable image or shader never costs a player their actor.
      if (!this.warned && !this.gl.isContextLost()) {
        console.warn("Using compact figures for unavailable character art", error);
        this.warned = true;
      }
      return undefined;
    }
  }
  restore() {
    this.ready = false;
    if (this.packs.size) void this.fetch(this.images, this.packs);
  }
  draw(
    who: Sitter,
    view: readonly number[],
    from: LightView,
    alpha: number,
    rims: readonly [V, V],
    off: Float32Array,
    wounds: Float32Array,
  ) {
    const look = who.parts[0]?.look;
    if (!this.ready) return;
    if (who.room) return this.drawMachine(who, view, from, alpha, rims, off, wounds);
    if (!look) return;
    const outfit = design(look);
    const bank = this.bank!;
    const { falls, bones, heading, expression, fingers, flat } = who;
    const gl = this.gl;
    const face = bank.textures.get(outfit.plate);
    const cloth = bank.textures.get(outfit.cloth);
    if (outfit.hard && !bank.textures.has("ballistic")) return;
    const plate = outfit.armor ? bank.textures.get(outfit.armor.sheet) : cloth;
    if (!bank.board.pieces.length || !face || !cloth || !plate) return;
    const leg = bank.textures.get("titanium");
    const utility = bank.textures.get("utility");
    if (outfit.utility && !utility) return;
    const ink = bank.textures.get("ink");
    if ((!leg && (outfit.limbs[2] || outfit.limbs[3])) || (!ink && outfit.f.ink === "sleeves"))
      return;
    // An unavailable close-up group must never leave a partial actor.
    let shape = bank.board;
    if (!falls && (this.mode === "portrait" || from.side !== undefined)) {
      let complete = true;
      for (const part of outfit.parts)
        if (!bank.detail.byName.has(part)) {
          complete = false;
          break;
        }
      if (complete) shape = bank.detail;
    }
    const { program, u } = bank.light;
    const held = who.parts.find((piece) => !piece.mount && LONG.has(piece.part));
    const dropped = who.parts[0]?.part.startsWith("held-");
    transforms(this.skin, bind, held && !dropped ? supporting(bones, held.part) : bones, heading);
    gl.useProgram(program);
    gl.uniform1i(u("rigid"), 0);
    let bound: WebGLVertexArrayObject | undefined;
    gl.uniformMatrix4fv(u("skin"), false, this.skin);
    gl.uniformMatrix4fv(u("view"), false, view);
    gl.uniform4fv(u("expression"), expression ?? DARK);
    gl.uniform4fv(u("hand"), fingers ?? CLOSED);
    gl.uniformMatrix2x3fv(u("handPlane"), false, handPlanes);
    gl.uniform1i(u("fist"), who.clenched ? 1 : 0);
    gl.uniform1fv(u("missing"), off);
    gl.uniform4fv(u("drape"), who.drape ?? DARK);
    gl.uniform4fv(u("reg"), outfit.registration);
    gl.uniform4fv(u("contour"), outfit.contour);
    gl.uniform4fv(u("planes"), outfit.planes);
    gl.uniform4fv(u("profileShape"), outfit.shape);
    gl.uniform4fv(u("features"), outfit.nose);
    gl.uniform4fv(u("style"), outfit.hair);
    const raised = outfit.parts.has("rider") || outfit.parts.has("fur");
    gl.uniform1f(u("collar"), outfit.parts.has("stand") ? 2 : raised ? 1 : 0);
    const [x, y, z] = bones.handR.o,
      hip = bones.pelvis.o;
    gl.uniform1f(
      u("pocket"),
      smooth(0.098, 0.034, Math.hypot(x - hip[0] - 0.16, y - hip[1] - 0.032, z - hip[2] - 0.043)),
    );
    gl.uniform1f(u("alpha"), alpha);
    gl.uniform1i(u("flatPass"), falls ? 1 : 0);
    gl.uniform4fv(u("flatColor"), flat ? [...flat.color, flat.by] : DARK);
    if (!falls) {
      this.light(outfit, who, from, rims, wounds);
      const bindSampler = (slot: number, name: string, texture: WebGLTexture) => {
        gl.activeTexture(gl.TEXTURE0 + slot);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(u(name), slot);
      };
      // The apartment keeps its district and comparison shadow map on
      // units 4 and 5 between draws. The legacy print atlas uses 15.
      bindSampler(6, "portrait", face);
      bindSampler(14, "clothMap", cloth);
      bindSampler(21, "utilityMap", utility ?? face);
      bindSampler(18, "vestMap", plate);
      bindSampler(19, "titaniumMap", leg ?? face);
      bindSampler(20, "inkMap", ink ?? face);
      gl.uniform4fv(u("limbs"), outfit.limbs);
      const body = look.kit?.body;
      const armour = outfit.armor;
      if (armour) {
        gl.uniform3fv(u("armorDye"), armour.dyes);
        const damage = who.parts.find((piece) => piece.armor)?.struck ?? 0;
        gl.uniform2f(
          u("condition"),
          armour.gloss,
          body ? 1 - remainingBodySp(body.sp, damage) / Math.max(1, body.max) : 0,
        );
      } else gl.uniform2f(u("condition"), 0, 0);
      bindSampler(17, "shieldMap", bank.textures.get("ballistic") ?? face);
      bindSampler(16, "trouserMap", bank.textures.get("tailored") ?? face);
      gl.uniform1i(u("uInk"), 15);
      gl.uniform4fv(u("fabric"), outfit.fabric);
      const print = who.parts[0]?.print;
      gl.uniform1f(u("printTile"), print?.tile ?? -1);
      gl.uniform3fv(u("uDye"), print?.dye ?? [0, 0, 0]);
      materials.forEach(([sampler, file], i) =>
        bindSampler(7 + i, sampler, bank.textures.get(file) ?? face),
      );
      gl.activeTexture(gl.TEXTURE0);
    }
    if (!dropped)
      for (const p of shape.pieces) {
        const count = falls ? p.shadow : p.count;
        if (count && outfit.parts.has(p.name)) {
          if (bound !== p.vao) gl.bindVertexArray((bound = p.vao));
          gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, (falls ? p.start : p.first) * 4);
        }
      }
    // A sitter can have a sidearm, a sheath, a sling AND a drawn prop.
    // Each uses its own grip without moving the hands or other mounts.
    const props: Dressed[] = [];
    let mounted = false;
    for (const piece of who.parts) {
      if (!piece.part.startsWith("held-")) continue;
      const name = heldSurface(piece.part);
      const p = shape.byName.get(name) ?? bank.board.byName.get(name);
      if (!p) continue;
      props.push(piece);
      const count = falls ? p.shadow : p.count;
      if (!count) continue;
      if (bound !== p.vao) gl.bindVertexArray((bound = p.vao));
      if (mounted || (piece.mount && piece.carrier)) {
        const pose =
          piece.mount && piece.carrier
            ? { ...bones, grip: mountFrame(bones, piece.mount, piece.carrier) }
            : bones;
        transforms(this.skin, bind, pose, heading, GRIP);
        gl.uniformMatrix4fv(u(GRIP_MATRIX), false, this.skin, GRIP * 16, 16);
        mounted = !!piece.mount;
      }
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, (falls ? p.start : p.first) * 4);
    }
    gl.bindVertexArray(null);
    return props;
  }
  private drawMachine(
    who: Sitter,
    view: readonly number[],
    from: LightView,
    alpha: number,
    rims: readonly [V, V],
    off: Float32Array,
    wounds: Float32Array,
  ) {
    const piece = who.parts[0];
    if (!piece || !isMachine(piece.part)) return;
    const gl = this.gl,
      bank = this.bank!;
    const p = bank.detail.byName.get(piece.part);
    const gear = bank.textures.get("hardware");
    if (!p || !gear) return;
    const { program, u } = bank.light;
    const { falls, flat } = who;
    // These pivots are already in their own frame. Human grip and body
    // corrections would move a rotor off its axle or a barrel off the flash.
    transforms(this.skin, who.rest, who.bones, who.heading);
    gl.useProgram(program);
    gl.uniform1i(u("rigid"), 1);
    gl.uniformMatrix4fv(u("skin"), false, this.skin);
    gl.uniformMatrix4fv(u("view"), false, view);
    gl.uniform1fv(u("missing"), off);
    gl.uniform1f(u("alpha"), alpha);
    gl.uniform1i(u("flatPass"), falls ? 1 : 0);
    gl.uniform4fv(u("flatColor"), flat ? [...flat.color, flat.by] : DARK);
    if (!falls) {
      this.light(undefined, who, from, rims, wounds);
      gl.uniform3fv(u("coatings"), finishOf(piece.colors));
      gl.activeTexture(gl.TEXTURE0 + HARDWARE_SLOT);
      gl.bindTexture(gl.TEXTURE_2D, gear);
      gl.uniform1i(u("hardware"), HARDWARE_SLOT);
      gl.activeTexture(gl.TEXTURE0);
    }
    gl.bindVertexArray(p.vao);
    gl.drawElements(
      gl.TRIANGLES,
      falls ? p.shadow : p.count,
      gl.UNSIGNED_INT,
      (falls ? p.start : p.first) * 4,
    );
    gl.bindVertexArray(null);
    return [piece];
  }
  private light(
    outfit: Design | undefined,
    who: Sitter,
    from: LightView,
    rims: readonly [V, V],
    wounds: Float32Array,
  ) {
    const gl = this.gl,
      { u } = this.bank!.light;
    const { right, up, key, to } = from;
    const { flash } = who;
    gl.uniform4fv(u("wound"), wounds);
    if (outfit) {
      gl.uniform3fv(u("paint"), outfit.palette);
      gl.uniform3fv(u("headDye"), outfit.headDye);
      gl.uniform4fv(u("headFit"), outfit.headFit);
      gl.uniform4fv(u("marks"), outfit.marks);
    }
    gl.uniform2f(u("insert"), from.side ?? 0, from.t ?? 0);
    gl.uniform3fv(u("key"), key);
    gl.uniform3fv(u("to"), to);
    gl.uniform3fv(u("right"), right);
    gl.uniform3fv(u("up"), up);
    gl.uniform3fv(u("low"), who.low);
    gl.uniform3fv(u("high"), who.high);
    gl.uniform3fv(u("warm"), rims[0]);
    gl.uniform3fv(u("cool"), rims[1]);
    gl.uniform4fv(u("flash"), flash ? [...flash.color, flash.power] : [0, 0, 0, 0]);
    gl.uniform3fv(u("source"), flash?.at ?? [0, 0, 1]);
    gl.uniform1f(u("cut"), flash?.cut ?? -1);
    gl.uniform3fv(u("fixture"), who.source?.color ?? [0, 0, 0]);
    gl.uniform3fv(u("bounce"), who.source?.way ?? [0, 0, 1]);
  }
}
