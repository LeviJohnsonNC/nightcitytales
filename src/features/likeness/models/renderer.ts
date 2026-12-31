import { sighted } from "./sight";
import { carriedPose, mountFrame } from "../mounts";
import { remainingBodySp } from "@/engine/skirmish/enlist";
import { BONES, type Bones } from "@/features/play/people/bones";
import { type V, dot } from "@/features/play/people/frames";
import { turnBy } from "@/features/skirmish/figures/body";
import type { Sitter, Dressed } from "@/features/skirmish/figures/studio";
import type { Look } from "@/features/skirmish/skirmishCast";
import {
  bind,
  handPlanes,
  smooth,
  supporting,
  heldFits,
  restingWrists,
  gripFingers,
} from "./hands";
import { design, type Design } from "./design";
import { library, sheets, type GL } from "./library";
import { singleModel, type Mode } from "./room";
import { SECTORS } from "./fringe";
import { PANEL_COUNT, reflectors, writePanels } from "./reflectedLight";
import { finishOf } from "./machinery";
import { boardFile, detailFile, heldSurface, isMachine } from "./packs";

export type LightView = { to: V; right: V; up: V; key: V; side?: number; t?: number };
// Optional physical details travel with one private performance look.
// Keep them out of the shared cast catalog and serializable game state.
const headpiece = Symbol("headpiece");
type Headpiece = (
  gl: GL,
  sitter: Sitter,
  view: readonly number[],
  from: LightView,
  alpha: number,
) => void;
type Fitted = Look & { [headpiece]?: Headpiece };
export function fitHeadpiece(look: Look, draw: Headpiece): Fitted {
  return { ...look, [headpiece]: draw };
}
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
const CLOSED = new Float32Array(8);
const DARK = [0, 0, 0, 0] as const;
const FIXED_DOCK = [0, 0, 0, 1] as const;
const materials = Object.entries(sheets);
const HARDWARE_SLOT = 7 + materials.findIndex(([name]) => name === "hardware");

// Stage, portrait and apartment all use this same checklist at load and
// draw time. A missing portrait affects that person alone, and a failed
// close-up pack can still use the complete board sculpture.
const imagesOf = new WeakMap<Design, string[]>();
function texturesFor(model: Design): readonly string[] {
  const existing = imagesOf.get(model);
  if (existing) return existing;
  const images = new Set<string>([...Object.values(sheets), model.plate, model.cloth]);
  if (model.trouserSheet) images.add(model.trouserSheet);
  if (model.footwear) images.add("footwear");
  if (model.parts.has("skirt")) images.add("tailored");
  if (model.utility) images.add("utility");
  if (model.hard) images.add("ballistic");
  if (model.armor) images.add(model.armor.sheet);
  if (model.limbs[2] || model.limbs[3]) images.add("titanium");
  if (model.f.ink === "sleeves") images.add("ink");
  if (model.plate !== "vex") images.delete("crown");
  if (model.f.beard === "none" || model.plate === "vex") images.delete("whiskers");
  const all = [...images];
  imagesOf.set(model, all);
  return all;
}

type Bank = ReturnType<typeof library>;
function fits(model: Design, shapes: Bank["board"]) {
  for (const part of model.surfaces) if (!shapes.byName.has(part)) return false;
  return true;
}

/** Draw the new surfaces in the same depth, stencil and lighting pass
 * as the remaining armor, devices, weapons and non-human subjects. */
export class Models {
  private ready = false;
  private warned = false;
  private bank?: Bank;
  private readonly panels = new Float32Array(3 * PANEL_COUNT);
  private readonly fringe = new Float32Array(SECTORS);
  private readonly gripping = new Float32Array(8);
  private readonly skin = new Float32Array(BONES.length * 16);
  private mode: Mode = "board";
  // Remember only bounded file ids for context restoration. A player can
  // edit their clothing or color hundreds of times in a single preview.
  private readonly images = new Set<string>();
  private readonly packs = new Set<string>();
  // Optional close-up files never become prerequisites for restoring a board.
  private readonly details = new Set<string>();
  private stream: { remaining: string[]; loading: boolean } | null = null;
  /** A dedicated context can opt into a fixed, authored lighting pass. */
  constructor(
    private readonly gl: GL,
    private readonly finish = "",
    private readonly corrective = "",
  ) {}
  async load(
    looks: Iterable<Look>,
    mode: Mode = "board",
    parts: readonly string[] = [],
    // A dedicated scene may supply its own fitting with the original surface
    // names. Keep it on this canvas. Other rooms still request the stock packs.
    fittings?: ReadonlyMap<string, string>,
  ) {
    this.mode = mode;
    const models = Array.from(looks, design);
    const machines = new Set(parts.filter(isMachine).map(detailFile));
    if (!models.length && !machines.size) return;
    const images = new Set(models.flatMap(texturesFor));
    const board = new Set<string>();
    for (const model of models)
      for (const part of model.surfaces) {
        const file = boardFile(part);
        board.add(fittings?.get(file) ?? file);
      }
    const packs = new Set<string>(singleModel(mode) ? [] : board);
    // The dedicated standoff has its own fittings and no board drawing loop.
    // Only the ordinary combat board can stream detail as it draws.
    const staged = mode === "board" && !fittings;
    const closeUps = (into = packs) => {
      for (const model of models)
        for (const part of model.surfaces) {
          const file = detailFile(part);
          into.add(fittings?.get(file) ?? file);
        }
      for (const part of parts)
        if (part.startsWith("held-")) into.add(detailFile(heldSurface(part)));
    };
    if (mode !== "room" && !staged) closeUps();
    if (machines.size) images.add("hardware");
    for (const id of machines) packs.add(id);
    const loaded = await this.fetch(images, packs);
    if (!loaded) return;
    const { bank } = loaded;
    // A missing scene mesh mustn't replace a full-size face with its
    // distance model if the original portrait is available.
    if (fittings && loaded.failed) {
      const missing = new Set<string>();
      for (const model of models)
        for (const part of model.surfaces) {
          if (!bank.detail.byName.has(part) && fittings.has(detailFile(part))) {
            missing.add(detailFile(part));
          }
        }
      if (missing.size) {
        await this.fetch(new Set(), missing);
        for (const file of missing) packs.add(file);
      }
    }
    // A portrait needs only its close-up pieces and a room only the
    // board set. Try the other tier before reverting to the old figures.
    // A repeat selection must keep its fallback alive even if that mesh
    // came from the previous selection. A recovered detail can evict it.
    if (
      models.some(
        (model) => !fits(model, bank.detail) && (singleModel(mode) || !fits(model, bank.board)),
      )
    ) {
      if (singleModel(mode)) {
        for (const id of board) packs.add(id);
        await this.fetch(new Set(), board);
      } else if (mode === "room" || staged) {
        closeUps();
        const other = new Set(packs);
        for (const id of board) other.delete(id);
        await this.fetch(new Set(), other);
      }
    }
    if (staged) {
      const extra = new Set<string>();
      closeUps(extra);
      for (const id of extra) {
        if (this.packs.has(id) || this.details.has(id)) continue;
        this.details.add(id);
        this.stream ??= { remaining: [], loading: false };
        this.stream.remaining.push(id);
      }
    }
    if (singleModel(mode)) {
      return () => {
        bank.select(images, packs);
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
      const bank = library(this.gl, packs, this.mode, this.finish, this.corrective);
      const failed = await bank.load(images, packs, this.mode);
      if (failed) this.warn(failed.reason);
      if (this.gl.isContextLost()) return;
      this.bank = bank;
      this.ready = true;
      for (const id of images) this.images.add(id);
      for (const id of packs) this.packs.add(id);
      return { bank, failed };
    } catch (error) {
      this.warn(error);
      return undefined;
    }
  }
  private warn(error: unknown) {
    if (!this.warned && !this.gl.isContextLost()) {
      console.warn("Using compact figures for unavailable character art", error);
      this.warned = true;
    }
  }
  /** Called on ordinary board frames only. Let the first shot use a whole,
   * ready figure. Never change tiers partway through a close-up. */
  streamDetails(): boolean {
    const { bank, stream } = this;
    if (!this.ready || !bank || !stream || stream.loading || this.gl.isContextLost()) return false;
    if (!stream.remaining.length) {
      this.stream = null;
      return true;
    }
    stream.loading = true;
    const next = new Set(stream.remaining.splice(0, 2));
    void bank.load(new Set(), next, this.mode).then((failed) => {
      if (this.stream !== stream) return;
      stream.loading = false;
      if (failed) this.warn(failed.reason);
    });
    return false;
  }
  async restore() {
    this.ready = false;
    if (this.details.size) this.stream = { remaining: [...this.details], loading: false };
    if (!this.packs.size) return false;
    const restored = await this.fetch(this.images, this.packs);
    return !!restored && !restored.failed;
  }
  private surfaces(look: Look, close: boolean) {
    if (!this.ready || !this.bank) return;
    const model = design(look);
    for (const image of texturesFor(model)) if (!this.bank.textures.has(image)) return;
    const { detail, board } = this.bank;
    if (close && !this.stream && fits(model, detail)) return detail;
    if (fits(model, board)) return board;
    if ((!close || this.stream) && fits(model, detail)) return detail;
    return;
  }
  covers(look: Look) {
    return !!this.surfaces(look, singleModel(this.mode));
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
    const shape = this.surfaces(
      look,
      !who.falls && (singleModel(this.mode) || from.side !== undefined),
    );
    if (!shape) return;
    const outfit = design(look);
    const bank = this.bank!;
    const { falls, bones, heading, expression, fingers, flat } = who;
    const gl = this.gl;
    const face = bank.textures.get(outfit.plate)!;
    const cloth = bank.textures.get(outfit.cloth)!;
    const plate = outfit.armor ? bank.textures.get(outfit.armor.sheet)! : cloth;
    const leg = bank.textures.get("titanium");
    const footwear = !falls && outfit.footwear && bank.textures.get("footwear");
    const skirt = !falls && outfit.parts.has("skirt") && bank.textures.get("tailored");
    const utility = bank.textures.get("utility");
    const ink = bank.textures.get("ink");
    const { program, u } = bank.light;
    const held = who.parts.find((piece) => !piece.mount && heldFits.has(piece.part));
    const dropped = who.parts[0]?.part.startsWith("held-");
    const fitting =
      held && !dropped && !who.placed
        ? supporting(
            bones,
            held.part,
            who.parts.some((p) => p.part === "held-shield"),
            who.sight,
            who.release,
            !!who.stow,
          )
        : undefined;
    const pose = who.placed
      ? bones
      : fitting && held
        ? sighted(fitting.bones, held.part, who.sight ?? 0, outfit.visor || !!outfit.headFit[2])
        : fingers && !who.clenched && !held
          ? restingWrists(bones, who.pocket)
          : bones;
    const shown = who.stow && held ? carriedPose(pose, who.stow, look.kit, outfit.rack) : pose;
    transforms(this.skin, bind, shown, heading);
    gl.useProgram(program);
    gl.uniform1i(u("rigid"), 0);
    let bound: WebGLVertexArrayObject | undefined;
    gl.uniformMatrix4fv(u("skin"), false, this.skin);
    gl.uniformMatrix4fv(u("view"), false, view);
    const [blink, glance, brow, smile, down = 0, arch = 0, jaw = 0, near = 0] = expression ?? DARK;
    gl.uniform4f(u("expression"), blink, glance, brow, smile);
    gl.uniform4f(u("inflection"), down, arch, jaw, near);
    gl.uniform4fv(
      u("hand"),
      held && fitting
        ? gripFingers(held.part, fitting, this.gripping, fingers)
        : (fingers ?? CLOSED),
    );
    gl.uniformMatrix2x3fv(u("handPlane"), false, handPlanes);
    gl.uniform2f(u("handle"), fitting?.handle?.[0] ?? 0, fitting?.handle?.[1] ?? 0);
    gl.uniform4f(
      u("contact"),
      who.placed?.primary ?? fitting?.primary ?? 0,
      fitting?.brace ?? 0,
      who.placed?.support ?? fitting?.support ?? 0,
      who.placed?.thumbTravel ?? fitting?.thumbTravel ?? 0,
    );
    const claws = who.parts.some((p) => !p.mount && p.part === "held-claws");
    gl.uniform1i(u("fist"), who.clenched || claws ? 1 : 0);
    gl.uniform1fv(u("missing"), off);
    gl.uniform4fv(u("drape"), who.drape ?? DARK);
    gl.uniform4fv(u("hairTips"), who.hairTips ?? DARK);
    gl.uniform4fv(u("reg"), outfit.registration);
    const ears = outfit.sitting
      ? shape.byName.get("fitted-" + outfit.sitting + "-base")?.ears
      : undefined;
    gl.uniform2f(u("earOffset"), ears?.[0] ?? 0, ears?.[1] ?? 0);
    // The leather yoke sits on the arm joint. The work shirt reaches
    // over the sleeve and keeps most of its width on narrower shoulders.
    const overlap = outfit.cloth === "hide" ? 1 : outfit.cloth === "worker" ? 0.1 : 0.67;
    // A bare arm shares the fitted armhole with the garment.
    gl.uniform3f(
      u("shoulderInset"),
      1000 * (bind.armR.o[0] - who.rest.armR.o[0]),
      overlap,
      outfit.fabric[2]!,
    );
    gl.uniform4fv(u("profileShape"), outfit.shape);
    gl.uniform4fv(u("relief"), outfit.relief);
    gl.uniform1f(u("browTone"), outfit.brow);
    gl.uniform4fv(u("style"), outfit.hair);
    gl.uniform1i(
      u("tuck"),
      outfit.shoes === "boots" || outfit.shoes === "platforms" || outfit.shoes === "heels" ? 1 : 0,
    );
    const raised = outfit.parts.has("rider") || outfit.parts.has("fur");
    gl.uniform2f(
      u("collar"),
      outfit.parts.has("stand") ? 2 : raised ? 1 : 0,
      Number(outfit.highCollar),
    );
    // The same signed spring rolls the fingers and opens the welt.
    const pocket = outfit.parts.has("apron") ? 0 : (who.pocket ?? 0);
    gl.uniform1f(u("pocket"), Math.sign(pocket) * smooth(0.19, 0.97, Math.abs(pocket)));
    gl.uniform1f(u("alpha"), alpha);
    gl.uniform1i(u("flatPass"), falls ? 1 : 0);
    gl.uniform4fv(u("flatColor"), flat ? [...flat.color, flat.by] : DARK);
    if (!falls) {
      // A separate forelock can extend the cut. Reset between people,
      // especially when the next person is bald or wearing a hat.
      this.fringe.fill(120);
      for (const name of outfit.hairPieces) {
        const edge = shape.byName.get(name)?.fringe;
        if (edge)
          for (let i = 0; i < SECTORS; i++) this.fringe[i] = Math.min(this.fringe[i]!, edge[i]!);
      }
      gl.uniform4fv(u("fringe"), this.fringe);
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
      // Skirts, shoes and trousers use separate draws. Share one sampler so the
      // material program remains within 16 active fragment samplers.
      if (footwear) {
        gl.activeTexture(gl.TEXTURE0 + 22);
        gl.bindTexture(gl.TEXTURE_2D, footwear);
      }
      if (skirt) {
        gl.activeTexture(gl.TEXTURE0 + 23);
        gl.bindTexture(gl.TEXTURE_2D, skirt);
      }
      bindSampler(
        16,
        "trouserMap",
        (outfit.trouserSheet ? bank.textures.get(outfit.trouserSheet) : undefined) ?? face,
      );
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
        if (count && outfit.surfaces.has(p.name)) {
          const other =
            footwear && p.name.startsWith(outfit.shoes) ? 22 : skirt && p.name === "skirt" ? 23 : 0;
          if (other) gl.uniform1i(u("trouserMap"), other);
          const hem = pocket !== 0 && p.name.startsWith("coat-") && !outfit.parts.has("belt");
          if (hem) gl.uniform1i(u("hem"), 1);
          const offset = outfit.rack?.docks.get(p.name);
          if (offset) gl.uniform4fv(u("dock"), offset);
          if (bound !== p.vao) gl.bindVertexArray((bound = p.vao));
          gl.drawElements(
            gl.TRIANGLES,
            count,
            p.indexType,
            (falls ? p.start : p.first) * p.indexSize,
          );
          if (offset) gl.uniform4fv(u("dock"), DARK);
          if (hem) gl.uniform1i(u("hem"), 0);
          if (other) gl.uniform1i(u("trouserMap"), 16);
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
            ? {
                ...bones,
                grip: mountFrame(bones, piece.mount, piece.carrier, outfit.rack, piece.part),
              }
            : shown;
        transforms(this.skin, bind, pose, heading, GRIP);
        gl.uniformMatrix4fv(u(GRIP_MATRIX), false, this.skin, GRIP * 16, 16);
        mounted = !!piece.mount;
      }
      // The shield rides the forearm, but its rim and window must
      // keep their shape when the sleeve underneath is tailored.
      const shield = piece.part === "held-shield";
      if (shield) gl.uniform4fv(u("dock"), FIXED_DOCK);
      gl.drawElements(gl.TRIANGLES, count, p.indexType, (falls ? p.start : p.first) * p.indexSize);
      if (shield) gl.uniform4fv(u("dock"), DARK);
    }
    gl.bindVertexArray(null);
    if (
      !falls &&
      !flat &&
      !dropped &&
      !who.gone?.has("head") &&
      (!who.only || who.only.includes("head"))
    )
      (look as Fitted)[headpiece]?.(gl, who, view, from, alpha);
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
      p.indexType,
      (falls ? p.start : p.first) * p.indexSize,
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
      { u, combat } = this.bank!.light;
    const { right, up, key, to } = from;
    if (combat) {
      const { flash } = who;
      const count = Math.min(wounds.length / 4, who.wounds?.length ?? 0);
      gl.uniform1i(u("woundCount"), count);
      if (count) gl.uniform4fv(u("wound"), wounds, 0, count * 4);
      gl.uniform2f(u("insert"), from.side ?? 0, from.t ?? 0);
      if (flash) {
        gl.uniform4f(u("flash"), ...flash.color, flash.power);
        gl.uniform3fv(u("source"), flash.at);
        gl.uniform1f(u("cut"), flash.cut ?? -1);
      } else gl.uniform4f(u("flash"), 0, 0, 0, 0);
    }
    if (outfit) {
      gl.uniform3fv(u("paint"), outfit.palette);
      gl.uniform3fv(u("headDye"), outfit.headDye);
      gl.uniform4fv(u("headFit"), outfit.headFit);
      gl.uniform4fv(u("marks"), outfit.marks);
    }
    gl.uniform3fv(u("key"), key);
    gl.uniform3fv(u("to"), to);
    gl.uniform3fv(u("right"), right);
    gl.uniform3fv(u("up"), up);
    gl.uniform3fv(u("low"), who.low);
    gl.uniform3fv(u("high"), who.high);
    gl.uniform3fv(u("warm"), rims[0]);
    gl.uniform3fv(u("cool"), rims[1]);
    if (outfit && !this.finish) {
      writePanels(this.panels, reflectors(from, rims, who.source));
      gl.uniform3fv(u("panels"), this.panels);
    }
    gl.uniform3fv(u("fixture"), who.source?.color ?? [0, 0, 0]);
    gl.uniform3fv(u("bounce"), who.source?.way ?? [0, 0, 1]);
  }
}
