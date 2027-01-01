import { useState } from "react";
import { Clock3, MapPin, Stethoscope } from "lucide-react";
import { DEFAULT_START, formatTimeOfDay, getPlace, placeKeyOf, practicePlaces } from "@/engine";
import { savedLikeness } from "@/engine/likeness";
import { campaignImplants } from "@/features/campaign/cyberware";
import { standingAt } from "@/features/campaign/favours";
import { MENDING } from "@/features/campaign/injury";
import { inInstallationOrder } from "@/features/likeness/chrome";
import { INJURY } from "@/features/skirmish/skirmishGear";
import { Frame } from "@/features/cyberware/Frame";
import { Overlay } from "@/features/cyberware/Overlay";
import { firstChoice, price, selectedBase } from "@/features/cyberware/model";
import { bookedPart, useClinicPin } from "@/features/cyberware/pin";
import Studio from "@/features/cyberware/Studio";
import { GoThere } from "./GoThere";
import { dispositionBand } from "./hud/hudModel";
import type { Visit } from "./RipperdocSheet";
import { quoteCyberware, type useRipperdoc } from "./useRipperdoc";

export default function RipperdocChair({
  clinic,
  close,
  bundle,
  travelMode,
  travelBusy,
  onTravel,
}: Visit & {
  clinic: ReturnType<typeof useRipperdoc>;
  close: () => void;
}) {
  const [details, show] = useState(false);
  const { campaign, character, cyberware, vitals } = bundle;
  const { day, minute } = campaign;
  const { ripperdoc, injury, atPractice, practice } = clinic;
  const pin = useClinicPin(campaign.user_id, character.character.id);
  const { name, handle } = character.character;
  const standing = placeKeyOf(standingAt(campaign));
  const here = standing && practice.includes(standing) ? getPlace(standing) : undefined;
  const places = practicePlaces(practice, campaign.location_key ?? DEFAULT_START, travelMode);
  const location = here?.name ?? places[0]?.name ?? "Clinic";
  const doctor = ripperdoc?.name ?? "Ripperdoc";
  const band = ripperdoc ? dispositionBand(ripperdoc.disposition).label : "";
  const caption = injury
    ? INJURY[injury.part].name
    : atPractice
      ? "Clinic details"
      : "Find the clinic";
  return (
    <Frame
      mode="life"
      title="Ripperdoc"
      crumb={doctor}
      eyebrow={`Day ${day} / ${handle || name}`}
      close={close}
      caption={
        <>
          <MapPin />
          {location}
        </>
      }
      nav={
        <>
          <button className="cw-link" type="button" onClick={() => show(true)}>
            <Stethoscope />
            {caption}
          </button>
          <small>
            <Clock3 /> Day {day} / {formatTimeOfDay(minute)}
          </small>
        </>
      }
      detail={
        <>
          <p>
            {doctor} {band && " · " + band}
          </p>
          <p>{here?.blurb ?? "Preview the hardware here. Visit the clinic to have it fitted."}</p>
        </>
      }
    >
      {ripperdoc ? (
        <Studio
          mode="life"
          who={{
            name: handle || name,
            day,
            maximum: vitals.humanity_max,
            placement: savedLikeness(character.lifepath?.general).traits?.placement ?? {},
          }}
          initial={pin.current ? bookedPart(pin.current, cyberware) : firstChoice("mind")}
          pin={{ ...pin, current: pin.current ? bookedPart(pin.current, cyberware) : null }}
          leave={close}
          room={{
            installed: campaignImplants(inInstallationOrder(cyberware)),
            cash: vitals.eurobucks,
            humanity: vitals.humanity_current,
            inventory: bundle.inventory,
            steady: !!bundle.left.steady,
            waiting: clinic.waiting,
          }}
          busy={clinic.busy}
          passesHook={bundle.phase === "hook"}
          here={atPractice}
          doctor={doctor}
          practice={location}
          clock={{ day, minute }}
          quote={(choice) => quoteCyberware(bundle, choice.itemId, selectedBase(choice))}
          install={(choice, success) =>
            clinic.install(choice.itemId, selectedBase(choice), success)
          }
          message={clinic.message}
          failed={clinic.failed}
          clearMessage={clinic.clearMessage}
          directions={
            !atPractice &&
            onTravel && (
              <button type="button" className="cw-primary cw-other" onClick={() => show(true)}>
                <MapPin />
                Get directions
              </button>
            )
          }
        />
      ) : (
        <p>No ripperdoc is in this campaign's standing cast.</p>
      )}
      {details && (
        <Overlay
          title={doctor}
          kicker={location}
          close={() => show(false)}
          locked={clinic.busy}
          kind="cw-visit"
        >
          <div className="cw-info-body">
            <p>{band} · Prices include surgery. Your history with the doctor affects the wait.</p>
            {here && <p>{here.blurb}</p>}
            {!atPractice && (
              <>
                <p>Visit a practice to have the work done.</p>
                {onTravel && (
                  <GoThere
                    places={places.map((p) => ({
                      placeKey: p.placeKey,
                      name: p.name,
                      detail: p.districtName,
                      minutes: p.minutes,
                    }))}
                    busy={!!travelBusy}
                    onTravel={(key) => {
                      show(false);
                      close();
                      onTravel(key);
                    }}
                  />
                )}
              </>
            )}
            {injury && (
              <section>
                <h3>{INJURY[injury.part].name}</h3>
                <p>
                  {INJURY[injury.part].does} Treatment takes {MENDING.hours} hours.
                </p>
                <button
                  className="cw-primary"
                  type="button"
                  disabled={!!clinic.mendingRefusal || clinic.busy}
                  onClick={clinic.mend}
                >
                  {clinic.busy ? "In the chair…" : "Get it fixed for " + price(MENDING.cost)}
                </button>
                {clinic.mendingRefusal && <p className="cw-missing">{clinic.mendingRefusal}</p>}
              </section>
            )}
            {clinic.message && <p role="status">{clinic.message}</p>}
          </div>
        </Overlay>
      )}
    </Frame>
  );
}
