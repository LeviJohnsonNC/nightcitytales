import { useLayoutEffect, useRef, type ReactNode } from "react";
import { PanelsTopLeft } from "lucide-react";
import type { FirstNight } from "@/engine";
import { buildDescentFacts } from "@/features/opening/descent/descentFacts";
import { DoorArt } from "@/features/opening/DoorArt";
import { LandingBackdrop } from "@/features/opening/LandingBackdrop";
import { useNightScene } from "@/features/opening/nightPictures";
import type { LifeBundle } from "./lifeBundleOps";
import "@/features/opening/opening.css";
import "./first-reply.css";

type Props = {
  bundle: LifeBundle;
  first: FirstNight;
  text: string;
  speaker: string | null;
  composer: ReactNode;
  offer: ReactNode;
  busy: boolean;
  error: Error | null;
  onShowAll: () => void;
};

/** The first Life passage gets the whole room. Its composer, calls, fee,
 * questions and decisions are Life's. No turn starts by showing this page. */
export function FirstReply({
  bundle,
  first,
  text,
  speaker,
  composer,
  offer,
  busy,
  error,
  onShowAll,
}: Props) {
  const scene = useNightScene();
  const home = buildDescentFacts(bundle);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
  }, []);
  const address = home.placeName?.replace(/ Building$/, "") ?? "Home";
  const art = {
    choice: first.choice,
    ...(speaker && { person: { name: speaker } }),
    ...(first.good && { good: first.good }),
    ...(first.gear && { gear: first.gear }),
  };
  const paragraphs = text.split(/\n\s*\n|\s+(?=[“"][^"“]*[”"]$)/u);
  return (
    <div className="life-play">
      <main ref={scene} className="night-scene night-reply" data-choice={first.choice}>
        <LandingBackdrop facts={home} />
        <div className="night-content">
          <div className="night-copy">
            <p className="night-phase">{home.districtName ?? "Night City"}</p>
            <h1 ref={heading} tabIndex={-1} aria-describedby="night-answer">
              {address}
            </h1>
            <article id="night-answer">
              <div className="night-move">
                <DoorArt door={art} role={bundle.character.character.role} />
                <div>
                  <strong>{first.label}</strong>
                  {speaker && (
                    <p>
                      {speaker} · {offer ? "Job offer" : "On the line"}
                    </p>
                  )}
                </div>
              </div>
              <div className="night-passage">
                {paragraphs.map((paragraph, i) => (
                  <p key={i}>{paragraph}</p>
                ))}
              </div>
            </article>
          </div>
          <div className="night-actions">
            {offer && bundle.hook && (
              <div className="night-job">
                <p>
                  Offered fee <strong>{bundle.hook.terms.payout.toLocaleString("en-CA")} eb</strong>
                </p>
                <details>
                  <summary>Review, negotiate or pass</summary>
                  {offer}
                </details>
              </div>
            )}
            {composer}
            {busy && (
              <p className="night-notice" role="status">
                Waiting for a reply…
              </p>
            )}
            {error && (
              <p className="night-notice" role="alert">
                {error.message}
              </p>
            )}
          </div>
        </div>
        <button type="button" className="night-show" onClick={onShowAll}>
          <PanelsTopLeft aria-hidden size={17} /> Show full campaign
        </button>
      </main>
    </div>
  );
}
