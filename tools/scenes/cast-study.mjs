/** Local, deterministic contact sheet of the actual appearance preview.
 * node tools/scenes/cast-study.mjs http://127.0.0.1:5837 /tmp/cast --metal
 * Optional flags: list=solo,ember,rook,echo size=480 angles=0,38,92 full
 */
import { strict as assert } from "node:assert";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { launchBrowser, positional, verifyRenderer } from "../art/models/browser.mjs";
const [base, dir, ...args] = positional;
if (!base || !dir || !["127.0.0.1", "localhost"].includes(new URL(base).hostname))
  throw Error("Use a local Vite server");
const opt = (arg, backup) =>
  args.find((a) => a.startsWith(arg + "="))?.slice(arg.length + 1) ?? backup;
const list = opt("list", "solo,ember,rook,echo").split(",");
const angles = opt("angles", "24").split(",").map(Number);
const size = Number(opt("size", "460")),
  full = args.includes("full");
const columns = Number(opt("cols", angles.length === 1 ? "4" : String(angles.length)));
await mkdir(dir, { recursive: true });
const browser = await launchBrowser();
try {
  const errors = [];
  const page = await browser.newPage({
    viewport: { width: 1200, height: 960 },
    reducedMotion: "reduce",
  });
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (m) => {
    if (
      ["error", "warning"].includes(m.type()) &&
      /compac[t] figures|GL_|shader|error|INVALID/i.test(m.text())
    ) {
      console.log(m.text().slice(0, 1100));
      if (/compac[t] figures|GL_INVALID|GL_OUT_OF_MEMORY|WebGL: INVALID/.test(m.text()))
        errors.push(m.text());
    }
  });
  await page.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.origin !== new URL(base).origin) return r.abort();
    if (u.pathname === "/cast-sheet")
      return r.fulfill({
        contentType: "text/html",
        body: "<!doctype html><html><body></body></html>",
      });
    return r.continue();
  });
  await page.goto(base + "/cast-sheet");
  const info = await page.evaluate(
    async ({ size, full, list, angles, columns, args, query, light, pose }) => {
      const [{ Preview }, { CAST }, { reviewDweller }, { design }, { BASE_FACE }] =
        await Promise.all([
          import("/src/features/likeness/preview.ts"),
          import("/src/features/skirmish/skirmishCast.ts"),
          import("/src/features/likeness/examples.ts"),
          import("/src/features/likeness/models/design.ts"),
          import("/src/engine/likeness.ts"),
        ]);
      const stage = document.createElement("canvas");
      stage.width = size;
      stage.height = full ? Math.round(size * (args.includes("wide") ? 0.97 : 1.97)) : size;
      const preview = new Preview(stage);
      const gl = stage.getContext("webgl2");
      // Inspection lens. Keep the fitted mesh, pose and lights and just
      // reframe the shot around one joint in the actor's own space.
      const aim = args.find((a) => a.startsWith("focus="))?.slice(6);
      if (aim) {
        const elevation =
          (Number(args.find((a) => a.startsWith("elev="))?.slice(5) ?? 0) * Math.PI) / 180;
        const span = Number(
          args.find((a) => a.startsWith("span="))?.slice(5) ??
            (aim.startsWith("hand") ? 0.24 : 0.41),
        );
        const c = Math.cos(elevation),
          s = Math.sin(elevation);
        const into = preview.studio.into.bind(preview.studio);
        preview.studio.into = (who, m, at, from, fade) => {
          const { o, y } = who.bones[aim];
          const where = o.map(
            (v, i) =>
              v + y[i] * (aim.startsWith("hand") ? 0.061 : aim.startsWith("foot") ? 0.084 : 0),
          );
          const angle = who.heading;
          const sx = 2 / span;
          const depth = -where[0] * Math.cos(angle) + where[1] * Math.sin(angle);
          const x = where[0] * Math.sin(angle) + where[1] * Math.cos(angle);
          into(
            who,
            [
              -sx / who.size,
              0,
              0,
              0,
              0,
              (-s * sx) / who.size,
              -0.36 * c,
              0,
              0,
              (c * sx) / who.size,
              -0.36 * s,
              0,
              sx * x,
              -sx * (where[2] * c - depth * s),
              0,
              1,
            ],
            at,
            { ...from, up: [0, -s, c], to: [0, c, s] },
            fade,
          );
        };
      }
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const sheet = document.createElement("canvas");
      sheet.width = columns * stage.width;
      const compare = args.includes("compare");
      const { residentOf } = await import("/tools/art/models/residents.ts");
      const times = args
        .find((a) => a.startsWith("times="))
        ?.slice(6)
        .split(",")
        .map(Number);
      const count =
        list.length * angles.length * (times?.length ?? 1) +
        (compare ? list.filter((key) => key.startsWith("resident:")).length : 0);
      sheet.height = Math.ceil(count / columns) * stage.height;
      const pen = sheet.getContext("2d");
      const subjects = [];
      let i = 0;
      const { machines, mountMachine } = await import("/tools/art/models/machine-study.ts");
      const capture = (key, angle, picture = stage) => {
        const w = stage.width,
          h = stage.height;
        pen.save();
        pen.translate((i % columns) * w, Math.floor(i / columns) * h);
        const bg = pen.createLinearGradient(0, 0, w, h * 0.54);
        bg.addColorStop(0, "#482029");
        bg.addColorStop(0.52, "#1a151f");
        bg.addColorStop(1, "#162432");
        pen.fillStyle = bg;
        pen.fillRect(0, 0, w, h);
        if (picture) {
          const scale = Math.min(w / picture.width, h / picture.height);
          const iw = picture.width * scale,
            ih = picture.height * scale;
          pen.drawImage(picture, (w - iw) * 0.5, (h - ih) * 0.5, iw, ih);
        }
        if (!args.includes("clean")) {
          pen.fillStyle = "#090912c9";
          const label =
            key
              .replace(/^(body|armor|helm|wear|head)-/, "")
              .replaceAll("_", " ")
              .toUpperCase() +
            " / " +
            angle +
            (typeof angle === "number" ? "°" : "");
          pen.font = "bold 14px monospace";
          pen.fillRect(0, h - 27, Math.min(w, Math.ceil(pen.measureText(label).width) + 18), 27);
          pen.fillStyle = "#ffe2b3";
          pen.fillText(label, 9, h - 8, w - 18);
        }
        pen.restore();
        if (gl.getError() !== gl.NO_ERROR) throw Error("GL error " + key);
        i++;
      };

      for (const key of list) {
        if (Object.hasOwn(machines, key)) {
          const draw = await mountMachine(preview.studio, gl, key);
          const name = "thing-" + machines[key];
          const installed = preview.studio.models.bank?.detail.byName.has(name);
          if (!installed && !args.includes("legacy")) throw Error("No model for " + key);
          for (const angle of angles) {
            draw(
              angle,
              light,
              Number(new URLSearchParams(query).get("time")),
              args.includes("above") ? 0.81 : 0.29,
            );
            capture(key, angle);
          }
          subjects.push([key, name, installed ? "installed" : "legacy"]);
          continue;
        }
        const params = new URLSearchParams(query);
        const [subject, option, frame = "m"] = key.split("-");
        const suit = subject === "helm" || subject === "body" || subject === "armor";
        params.set("model", suit || subject === "deploy" || subject === "held" ? frame : key);
        if (subject === "deploy") params.set("deploy", option);
        if (suit && subject !== "body") params.set("head", option);
        if (suit && subject !== "helm") params.set("body", option);
        const resident = key.startsWith("resident:") ? residentOf(key.slice(9)) : undefined;
        if (compare && resident) {
          const art = resident.image ? new Image() : null;
          if (art) {
            art.src = resident.image;
            await art.decode();
          }
          capture(resident.name, art ? "ART" : "", art);
        }
        let look =
          resident?.appearance ??
          (subject === "named" || subject === "carrier"
            ? CAST[option]?.look
            : (reviewDweller(params)?.appearance ?? CAST[key]?.look));
        if (["cut", "beard", "wear", "head", "face"].includes(subject)) {
          const source = frame === "w" ? CAST.netrunner.look : CAST.medtech.look;
          const face = {
            ...BASE_FACE,
            skin: source.colors.skin,
            color: "#50312b",
            frame: frame === "w" ? "curved" : "straight",
          };
          look = { ...source };
          if (subject === "cut") look.likeness = { ...face, hair: option };
          if (subject === "face") look.likeness = { ...face, face: option, hair: "bald" };
          if (subject === "beard") look.likeness = { ...face, beard: option, hair: "buzz" };
          if (subject === "head") look.head = option;
          if (subject === "wear") look.wear = option;
        }
        if (subject === "held") {
          if (!look?.kit) throw Error("Use a review model for held props");
          look = {
            ...look,
            kit: {
              ...look.kit,
              weapons: [{ kind: option, id: key, name: option, mount: "sling" }],
            },
          };
        }
        if (look?.likeness && params.has("traits")) {
          const update = JSON.parse(params.get("traits"));
          look = { ...look, likeness: { ...look.likeness, ...update } };
        }
        if (!look) throw Error("No subject " + key);
        const model = design(look);
        await preview.dress(look, pose === "crouch" ? "ready" : pose);
        if (subject === "held") {
          const part = "held-" + option;
          if (
            !preview.parts.some((p) => p.part === part) ||
            !preview.studio.models.bank.detail.byName.has(option === "rifle" ? "rifle" : part)
          )
            throw Error("Missing prop " + part);
          if (!(preview.studio.tip(part) > 0)) throw Error("No effect marker for " + key);
        }
        if (subject === "carrier") {
          const item = CAST[option];
          const rig = preview.body;
          const kind = frame === "m" ? "heavyPistol" : frame;
          const parts = ["held-" + kind, item.carries];
          await preview.studio.load(parts, [look], "portrait");
          rig.kind = kind;
          rig.manner = item.manner;
          rig.behind = item.manner === "shield";
          rig.settle();
          for (const part of parts) preview.parts.push({ part, colors: look.colors });
        }
        const raise = params.get("raise");
        if (raise) {
          // The ready preview may already hold a sidearm. An override
          // must replace that prop before the renderer fits either palm.
          preview.parts = preview.parts.filter((p) => p.mount || !p.part.startsWith("held-"));
          const part = "held-" + raise;
          await preview.studio.load([part], [look], "portrait");
          const rig = preview.body;
          rig.kind = raise;
          rig.mode = "aim";
          rig.settle();
          preview.parts.push({ part, colors: look.colors, look });
          if (!preview.studio.models.bank.detail.byName.has(raise === "rifle" ? "rifle" : part))
            throw Error("No weapon " + part);
        }
        if (pose === "crouch") {
          const rig = preview.body;
          rig.mode = "lowAim";
          rig.crouched = 1;
          rig.settle();
        }
        if (params.has("deploy")) {
          const device = look.chrome?.devices.find((d) => d.kind === params.get("deploy"));
          if (!device) throw Error(key + " lacks " + params.get("deploy"));
          preview.deploy(device);
          if (!preview.parts.some((p) => p.device === device && p.extension === 1))
            throw Error("Mechanism failed to extend");
        }
        const body = preview.parts.find((p) => p.armor);
        if (body) body.struck = Number(params.get("struck") ?? 0);
        if (
          !preview.studio.models.ready ||
          [...model.surfaces].some((part) => !preview.studio.models.bank.detail.byName.has(part)) ||
          !preview.studio.models.bank.textures.has(model.plate) ||
          !preview.studio.models.bank.textures.has(model.cloth) ||
          ((model.limbs[2] || model.limbs[3]) &&
            !preview.studio.models.bank.textures.has("titanium")) ||
          (model.f.ink === "sleeves" && !preview.studio.models.bank.textures.has("ink")) ||
          (model.armor && !preview.studio.models.bank.textures.has(model.armor.sheet)) ||
          (model.utility && !preview.studio.models.bank.textures.has("utility")) ||
          (model.hard && !preview.studio.models.bank.textures.has("ballistic"))
        )
          throw Error("Fallback used for " + key);
        for (const time of times ?? [params.has("mode") ? 0 : null]) {
          // Sample the same idle, clock, fingers and expression as the live
          // preview. Holding a static pose lets us inspect just the eyes.
          const rig = preview.body;
          if (time !== null) {
            // Synchronize the authored expression when comparing facial hair,
            // optics and cosmetics on actors with different personal clocks.
            if (params.has("mood"))
              rig.bearing = { ...rig.bearing, mood: params.get("mood"), offset: 0, tempo: 1 };
            rig.quiet = false;
            rig.lived = time;
            if (pose === "idle" || args.includes("expression")) rig.idleAt = time;
            if (params.has("mode")) {
              rig.strolls = false;
              rig.mode = params.get("mode");
            }
            if (pose !== "still") rig.settle();
          }
          for (const angle of angles) {
            preview.view(angle, !full, light, true);
            capture(resident?.name ?? key, time === null ? angle : time.toFixed(2) + "s");
          }
        }
        subjects.push([key, model.plate, model.f.hair, model.wear]);
      }
      document.body.style = "margin:0;background:#12131a";
      document.body.append(sheet);
      const renderer = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
      const bank = preview.studio.models.bank;
      const geometry = { detail: bank?.detail.bytes ?? 0, board: bank?.board.bytes ?? 0 };
      preview.dispose();
      return { subjects, geometry, renderer, width: sheet.width, height: sheet.height };
    },
    {
      size,
      full,
      list,
      angles,
      columns,
      args,
      query: opt("query", "guns="),
      light: opt("light", "day"),
      pose: opt("pose", "still"),
    },
  );
  verifyRenderer(info.renderer);
  console.log(JSON.stringify(info));
  const image = await page.evaluate(
    () => document.querySelector("canvas").toDataURL().split(",")[1],
  );
  await writeFile(join(dir, "Sheet.png"), Buffer.from(image, "base64"));
  await writeFile(join(dir, "Check.json"), JSON.stringify(info, null, 2));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
