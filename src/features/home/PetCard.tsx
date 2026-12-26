/** The cat or the dog, picked: what it thinks of them, and what can be done about it. A stray has
 * one too, and wants a name before it can have a bed. */
import { useId, useState, type FormEvent } from "react";
import { Dog, Cat, Hand, PawPrint, Pencil } from "lucide-react";
import {
  COATS,
  COLLARS,
  lovesOf,
  loveWords,
  PET_NAME_MOST,
  PET_STAGES,
  petLooks,
  petStage,
  type Pet,
} from "@/engine/homeRoom";
import { colorName } from "./homeWords";
import type { HomeStage, Seen } from "./stage/stage";

const hang = (stage: HomeStage) => (el: HTMLElement | null) => void (stage.card = el);

export function PetCard({ stage, seen }: { stage: HomeStage; seen: Seen }) {
  const [naming, setNaming] = useState(false);
  if (seen.pet === "stray" && seen.stray !== null)
    return (
      <div className="hm-card hm-pet" role="group" aria-label="A stray cat" ref={hang(stage)}>
        <p className="hm-card-name">
          <strong>A stray cat</strong>
          <span>A {COATS[seen.stray]!.words}. It belongs to nobody and it knows it.</span>
        </p>
        <Name of="cat" start="" does="Let it stay" onName={(name) => stage.company.takeIn(name)} />
        <div className="hm-card-do">
          <button type="button" onClick={() => stage.company.sendOff()}>
            Not tonight
          </button>
        </div>
      </div>
    );
  const pet = seen.pets.find((p) => p.kind === seen.pet);
  if (!pet) return null;
  const { kind } = pet;
  return (
    <div className="hm-card hm-pet" role="group" aria-label={pet.name} ref={hang(stage)}>
      <div className="hm-card-name">
        <strong>
          {pet.name}
          {!naming && (
            <button
              type="button"
              className="hm-rename"
              aria-label={`Change ${pet.name}'s name`}
              title="Change its name"
              onClick={() => setNaming(true)}
            >
              <Pencil aria-hidden />
            </button>
          )}
        </strong>
        <span>{petLooks(pet)}</span>
      </div>
      {naming && (
        <Name
          of={kind}
          start={pet.name}
          does="Call it that"
          onName={(name) => {
            setNaming(false);
            stage.company.rename(kind, name);
          }}
        />
      )}
      <Feeling pet={pet} />
      {kind === "cat" && (
        <div className="hm-colors">
          <div role="group" aria-label="Collar">
            <span aria-hidden>Collar</span>
            <button
              type="button"
              className="hm-dot hm-none"
              aria-label="No collar"
              title="No collar"
              aria-pressed={pet.collar === null}
              onClick={() => stage.company.collar(kind, null)}
            />
            {COLLARS.map((hex, i) => (
              <button
                key={hex}
                type="button"
                className="hm-dot"
                data-glow
                style={{ "--dot": hex } as React.CSSProperties}
                aria-label={colorName(hex)}
                title={colorName(hex)}
                aria-pressed={pet.collar === i}
                onClick={() => stage.company.collar(kind, i)}
              />
            ))}
          </div>
        </div>
      )}
      <div className="hm-card-do">
        <button type="button" onClick={() => stage.company.fussOver(kind)}>
          <Hand aria-hidden /> {pet.sulk ? "Say sorry" : "Make a fuss"}
        </button>
      </div>
    </div>
  );
}

/** How it feels, in words, with paws for how far along that is. */
function Feeling({ pet }: { pet: Pet }) {
  const stage = petStage(pet);
  const love = stage > 0 ? lovesOf(pet) : null;
  const words = pet.sulk ? "Not speaking to you" : PET_STAGES[stage]![1];
  return (
    <div className="hm-feels" data-sulk={pet.sulk > 0 || undefined}>
      <p>
        <span className="hm-paws" aria-hidden>
          {PET_STAGES.map(([from], i) => (
            <PawPrint key={from} data-on={i <= stage || undefined} />
          ))}
        </span>
        {words}
      </p>
      {pet.sulk > 0 ? (
        <p className="hm-likes">
          You were gone a while. It will get over it, if you make an effort.
        </p>
      ) : (
        love && <p className="hm-likes">Likes {loveWords(love)}.</p>
      )}
    </div>
  );
}

function Name({
  of,
  start,
  does,
  onName,
}: {
  of: Pet["kind"];
  start: string;
  does: string;
  onName: (name: string) => void;
}) {
  const id = useId();
  const [name, setName] = useState(start);
  const go = (e: FormEvent) => {
    e.preventDefault();
    onName(name);
  };
  return (
    <form className="hm-name" onSubmit={go}>
      <label htmlFor={id}>What is it called?</label>
      <div>
        <input
          id={id}
          value={name}
          maxLength={PET_NAME_MOST}
          autoComplete="off"
          placeholder={of === "cat" ? "Let me think of one" : "Unit 7"}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit">{does}</button>
      </div>
    </form>
  );
}

/** Whoever lives here, by name, wherever in the room they have got to. */
export function PetRow({ stage, seen }: { stage: HomeStage; seen: Seen }) {
  if (!seen.pets.length && seen.stray === null) return null;
  const pick = (who: NonNullable<Seen["pet"]>) => {
    stage.mode("live");
    stage.company.pick(who);
  };
  return (
    <p className="hm-pets">
      {seen.pets.map((p) => (
        <button
          key={p.kind}
          type="button"
          aria-expanded={seen.pet === p.kind}
          onClick={() => pick(p.kind)}
        >
          {p.kind === "cat" ? <Cat aria-hidden /> : <Dog aria-hidden />}
          {p.name}
          {p.sulk > 0 && <span>, sulking</span>}
        </button>
      ))}
      {seen.stray !== null && (
        <button
          type="button"
          data-new
          aria-expanded={seen.pet === "stray"}
          onClick={() => pick("stray")}
        >
          <Cat aria-hidden /> A cat at your door
        </button>
      )}
    </p>
  );
}
