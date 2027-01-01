import { useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { getVehicle, MOTORPOOL_TIERS, vehicleTravelRule, type Vehicle } from "@/engine";
import { liveMotorpool } from "@/features/play/roleAbilityModel";
import { Inspect, Keepsake, Readout, Stage } from "./Stage";
import { useReturnFocus, artwork, rankOf, type Props } from "./stageModel";
import "./garage.css";

const pictures: Record<string, [string, number?]> = {
  compact_groundcar: ["compact"],
  high_performance_groundcar: ["rally"],
  roadbike: ["motorpool", 0],
  superbike: ["motorpool", 1],
  super_groundcar: ["motorpool", 2],
  gyrocopter: ["motorpool", 3],
  helicopter: ["air", 0],
  av_4: ["air", 1],
  aerozep: ["air", 2],
  av_9: ["air", 3],
  jetski: ["water", 0],
  speedboat: ["water", 1],
  cabin_cruiser: ["water", 2],
  yacht: ["water", 3],
};

const family = MOTORPOOL_TIERS.flatMap((tier) =>
  tier.vehicleIds.flatMap((id) => {
    const vehicle = getVehicle(id);
    return vehicle ? [{ vehicle, rank: tier.minRank }] : [];
  }),
);

function Ride({ vehicle }: { vehicle: Vehicle }) {
  const [plate, corner] = pictures[vehicle.id] ?? [];
  if (!plate) return null;
  return (
    <div
      className="rs-ride"
      aria-hidden
      style={{
        backgroundImage: "url(" + artwork(plate) + ")",
        backgroundSize: corner === undefined ? "cover" : "201% 201%",
        backgroundPosition:
          corner === undefined
            ? "center"
            : (corner % 2 ? "right" : "left") + " " + (corner < 2 ? "top" : "bottom"),
      }}
    />
  );
}

const racer = "high_performance_groundcar";

export function Garage({ file }: Props) {
  const pool = file.live && liveMotorpool(file.live.campaign, file.data);
  const rank = rankOf(file);
  const [choice, setChoice] = useState<string>();
  const [inside, setInside] = useState<"cabin" | "readout">();
  const cabin = useReturnFocus(inside === "cabin");
  const enter = useReturnFocus(inside === "readout");
  const position = family.findIndex(({ vehicle }) => vehicle.id === (choice ?? pool?.out?.id));
  const index = position < 0 ? 0 : position;
  const current = family[index];
  if (!current) return <p>No vehicles on file.</p>;
  const { vehicle, rank: minimum } = current;
  const { kmh, spanMinutes } = vehicleTravelRule(vehicle);
  const rally = vehicle.id === racer;
  const status =
    vehicle.id === pool?.out?.id
      ? "In use"
      : vehicle.id === pool?.incoming?.vehicle.id
        ? "On the way"
        : rank < minimum
          ? "Preview · Moto " + minimum
          : "Available";
  function shift(direction: number) {
    const next = family[(index + family.length + direction) % family.length]!;
    setChoice(next.vehicle.id);
  }
  if (inside)
    return (
      <Stage back={() => setInside(undefined)} label="Back to garage" title="Dust Devil / Cabin">
        <div className="rs-scene">
          <img
            className="rs-art"
            src={artwork("cabin")}
            alt="A sunlit highway through a cracked windshield. A family photo is taped to the dash."
          />
          <Keepsake title="Ma & me" src={artwork("cabin")} point={[79, 57]} scale={1.62}>
            On the back, in faded ink · “She taught me to drive before I could reach the pedals.”
          </Keepsake>
        </div>
        <Readout
          title="First ride"
          tag="Keepsake"
          action="Garage"
          onClick={() => setInside(undefined)}
        >
          <p>Behind the wheel of No. 17. The rabbit in the photo still rides on the grille.</p>
        </Readout>
      </Stage>
    );
  return (
    <Stage title="Family motorpool" status={"Moto " + rank + (pool?.out ? "   /   1 out" : "")}>
      <div className="rs-scene" key={vehicle.id}>
        <Ride vehicle={vehicle} />
        {rally && (
          <>
            <Keepsake src={artwork("rally")} point={[34, 58]} title="Lucky passenger" scale={4.6}>
              Faded pink fur. A few stitches holding one ear on. Look for it inside the car.
            </Keepsake>
            <button
              ref={cabin}
              className="rs-cabin"
              type="button"
              onClick={() => setInside("cabin")}
            >
              Cabin <ArrowUpRight aria-hidden />
            </button>
          </>
        )}
        {vehicle.id === "compact_groundcar" && (
          <Keepsake src={artwork("compact")} point={[56, 39]} title="Rearview mirror" scale={5}>
            A little pink rabbit. Its twin rides on No. 17.
          </Keepsake>
        )}
        <Inspect title={"Inspect " + vehicle.name}>
          <div className="rs-closeup">
            <Ride vehicle={vehicle} />
          </div>
          <p>
            {vehicle.kind} / Moto {minimum} / {vehicle.seats}{" "}
            {vehicle.seats === 1 ? "seat" : "seats"} / {kmh} km/h / {spanMinutes} min per bridge
          </p>
        </Inspect>
      </div>
      <div className="rs-fleet">
        <button aria-label="Previous vehicle" onClick={() => shift(-1)}>
          <ChevronLeft aria-hidden />
        </button>
        {[-1, 0, 1].map((delta) => {
          const other = family[(index + delta + family.length) % family.length]!.vehicle;
          return (
            <button
              key={other.id}
              type="button"
              aria-label={other.name}
              title={other.name}
              aria-pressed={other.id === vehicle.id}
              onClick={() => shift(delta)}
            >
              <Ride vehicle={other} />
            </button>
          );
        })}
        <button aria-label="Next vehicle" onClick={() => shift(1)}>
          <ChevronRight aria-hidden />
        </button>
      </div>
      <Readout
        title={rally ? "Dust Devil" : vehicle.name}
        tag={status}
        {...(rally
          ? { action: "Get inside", actionRef: enter, onClick: () => setInside("readout") }
          : { action: "Find No. 17", onClick: () => setChoice(racer) })}
      >
        <p>
          {rally && vehicle.name + "   /   "}
          {vehicle.seats} {vehicle.seats === 1 ? "seat" : "seats"} / {kmh} km/h
        </p>
      </Readout>
      <div className="rs-row rs-catalog">
        <select
          aria-label="Family vehicles"
          value={vehicle.id}
          onChange={(event) => setChoice(event.target.value)}
        >
          {family.map(({ vehicle: v, rank }) => (
            <option key={v.id} value={v.id}>
              {v.name} · Moto {rank}
            </option>
          ))}
        </select>
        <span>
          {index + 1} / {family.length}
        </span>
      </div>
      {pool?.out && (
        <p className="rs-note">
          Checked out · {pool.out.name}
          {pool.incoming &&
            "   /   " + pool.incoming.vehicle.name + " arrives Day " + pool.incoming.arrivesOnDay}
        </p>
      )}
    </Stage>
  );
}
