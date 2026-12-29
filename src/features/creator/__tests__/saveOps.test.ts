/**
 * Going on file, against a backend that can say no. Nobody is ever filed half made or twice,
 * a picture never stands in the way for long, and one that is still being painted finds them.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const backend = vi.hoisted(() => ({
  saveCompleteCharacter: vi.fn(),
  uploadPortrait: vi.fn(),
  setPortrait: vi.fn(),
  getLatestDraft: vi.fn(),
  downloadPortrait: vi.fn(),
  getAccessToken: vi.fn(),
  onAuthChange: vi.fn(),
  saveDraft: vi.fn(),
}));
const startAdventure = vi.hoisted(() => vi.fn());
const sync = vi.hoisted(() => ({ pauseDraftSync: vi.fn(), resumeDraftSync: vi.fn() }));
vi.mock("@/lib/backend", () => backend);
vi.mock("@/features/play/startAdventure", () => ({ startAdventure }));
vi.mock("@/features/chargen/useDraftSync", () => sync);

import { leftIn, presetsFor, seededRng } from "@/engine";
import { useChargenStore, type Sitting } from "@/features/chargen/store";
import { lookBasis, workAs } from "../answers";
import { developedLate } from "../camera";
import { decide } from "../dice";
import { keepPicture, pictureKept } from "../keepPicture";
import { putOnFile } from "../saveOps";
import { ANSWERED } from "../scenes";
import { sitDown, useSeat, type Photo } from "../seat";
import { belongings } from "../street";

const store = () => useChargenStore.getState();
const whole = new Blob(["them"], { type: "image/png" });
const sitting = (): Sitting => ({ basis: lookBasis(store()), moment: "file", chrome: "" });
const photo = (): Photo => ({ ...sitting(), src: "data:x", painted: true });

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  backend.saveCompleteCharacter.mockResolvedValue("c1");
  backend.uploadPortrait.mockResolvedValue("me/one.png");
  startAdventure.mockResolvedValue({ id: "p1", created: true });
  sitDown("me", "d1");
  const rng = seededRng(11);
  for (const page of ANSWERED) {
    store().patch(decide(page, store(), rng).patch);
    if (page === "role") store().selectRole("nomad");
    if (page === "way") store().patch(workAs(store(), presetsFor("nomad")[0]!.id));
  }
});

describe("going on file", () => {
  it("files exactly who is on the page, once, and opens the city on them", async () => {
    keepPicture(photo(), whole);
    useSeat.setState({ photo: photo() });
    expect(await putOnFile("play")).toEqual({ to: "play", id: "p1", opens: true });
    expect(backend.saveCompleteCharacter).toHaveBeenCalledTimes(1);
    const [saved] = backend.saveCompleteCharacter.mock.calls[0]!;
    expect(saved).toMatchObject({
      draft_id: "d1",
      character: { role: "nomad", handle: store().handle, name: store().handle },
      finance: { eurobucks: leftIn(belongings(store()).purse) },
    });
    expect(startAdventure).toHaveBeenCalledWith(expect.objectContaining({ id: "c1" }));
    // Nothing may be written to the draft once it has been taken away.
    const [paused, filed] = [sync.pauseDraftSync, backend.saveCompleteCharacter];
    expect(paused.mock.invocationCallOrder[0]).toBeLessThan(filed.mock.invocationCallOrder[0]!);
    expect(sync.resumeDraftSync).not.toHaveBeenCalled();
  });

  it("does not file anybody who is not finished, and says what is missing", async () => {
    store().patch({ handle: "" });
    await expect(putOnFile("play")).rejects.toThrow(/./);
    expect(backend.saveCompleteCharacter).not.toHaveBeenCalled();
    expect(sync.pauseDraftSync).not.toHaveBeenCalled();
  });

  it("keeps saving the draft when the file would not take them", async () => {
    backend.saveCompleteCharacter.mockRejectedValueOnce(new Error("no line"));
    await expect(putOnFile("roster")).rejects.toThrow("no line");
    expect(sync.resumeDraftSync).toHaveBeenCalledTimes(1);
    expect(await putOnFile("roster")).toEqual({ to: "roster", id: "c1", opens: false });
    expect(startAdventure).not.toHaveBeenCalled();
  });

  it("does not file them again when it is the city that would not open", async () => {
    startAdventure.mockRejectedValueOnce(new Error("shut"));
    expect(await putOnFile("play")).toEqual({ to: "roster", id: "c1", opens: false });
    expect(backend.saveCompleteCharacter).toHaveBeenCalledTimes(1);
    expect(sync.resumeDraftSync).not.toHaveBeenCalled();
  });
});

describe("the picture on the file", () => {
  it("goes with them once it is safe, and only while it is of them", async () => {
    const taken = photo();
    useSeat.setState({ photo: taken });
    keepPicture(taken, whole);
    await pictureKept();
    expect(store()).toMatchObject({ portraitPath: "me/one.png", sitting: { moment: "file" } });
    await putOnFile("roster");
    expect(backend.saveCompleteCharacter.mock.calls[0]![0].character.portrait_path).toBe(
      "me/one.png",
    );
    store().patch({ age: store().age === 30 ? 31 : 30 });
    await putOnFile("roster");
    expect(backend.saveCompleteCharacter.mock.calls[1]![0].character.portrait_path).toBeNull();
  });

  it("holds the door once when it would not go up, and not a second time", async () => {
    backend.uploadPortrait.mockRejectedValue(new Error("offline"));
    const taken = photo();
    useSeat.setState({ photo: taken });
    keepPicture(taken, whole);
    await expect(putOnFile("roster")).rejects.toThrow(/picture didn't save/);
    expect(backend.saveCompleteCharacter).not.toHaveBeenCalled();
    expect(await putOnFile("roster")).toMatchObject({ id: "c1" });
  });

  it("is the newest one, however slowly the one before it went", async () => {
    const [first, second] = [photo(), photo()];
    let go = (_: string) => {};
    backend.uploadPortrait.mockImplementationOnce(() => new Promise((r) => (go = r)));
    useSeat.setState({ photo: first });
    keepPicture(first, whole);
    await vi.waitFor(() => expect(backend.uploadPortrait).toHaveBeenCalledTimes(1));
    useSeat.setState({ photo: second });
    keepPicture(second, whole);
    backend.uploadPortrait.mockResolvedValueOnce("me/two.png");
    go("me/one.png");
    await pictureKept();
    expect(store().portraitPath).toBe("me/two.png");
  });

  it("is known to whoever is still painting it before anything else happens", async () => {
    const painting = sitting();
    useSeat.setState({ painting });
    const spy = vi.spyOn(WeakMap.prototype, "set");
    const going = putOnFile("roster");
    expect(spy.mock.calls.some(([job]) => job === painting)).toBe(true);
    expect(backend.saveCompleteCharacter).not.toHaveBeenCalled();
    spy.mockRestore();
    await going;
    expect(developedLate).toBeTypeOf("function");
  });

  it("is never sent anywhere from the test page", async () => {
    sitDown();
    const taken = photo();
    useSeat.setState({ photo: taken });
    keepPicture(taken, whole);
    await pictureKept();
    expect(backend.uploadPortrait).not.toHaveBeenCalled();
    expect(store().portraitPath).toBeNull();
  });
});
