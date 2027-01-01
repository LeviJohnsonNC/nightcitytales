import type { GmAsk } from "@/features/life/gm/schema";

export function gmLifeTurnFn({ data }: { data: GmAsk }) {
  window.broadcastSource.asked.push({
    player: data.player,
    home: data.you.home ?? "",
    then: data.tonight.flatMap((t) => t.then ?? []),
  });
  const joining = /join/i.test(data.player);
  const passed = /not now|no thanks/i.test(data.player);
  const coffee = /coffee/i.test(data.player);
  const sleep = /bed/i.test(data.player);
  const dinner = /dinner/i.test(data.player);
  const together = /stretch dinner/i.test(data.player);
  const cards = /play cards/i.test(data.player);
  const talking = /whose deal/i.test(data.player);
  const watching = /watch tv/i.test(data.player);
  const pause = /pause the show/i.test(data.player);
  const arm = /arm around/i.test(data.player);
  const picture = /take a photo/i.test(data.player);
  const four = picture && /four/i.test(data.player);
  const evening = together
    ? "Sal steps inside. Yuri divides the noodles into three bowls. You switch off the neon cat. Yuri asks Sal, “Chili?” Sal replies, “All of it.”"
    : cards
      ? "You deal in Sal and Yuri. Sal laughs, “Watch his hands.”"
      : talking
        ? "Sal shrugs. Yuri asks, “You trusting me with the deck?”"
        : watching
          ? "Yuri settles beside you to watch the show. Sal walks out."
          : pause
            ? "You pause the show. Yuri sighs. “Long week.”"
            : arm
              ? "Yuri leans into your arm. You wait."
              : picture
                ? four
                  ? "The shutter clicks. All four of you fit in the frame."
                  : "The shutter clicks. You keep a picture of the three of you."
                : undefined;
  const stillHere = /long day/i.test(data.player);
  return {
    scene:
      evening ??
      (joining
        ? "Yuri hands you a mug, then slides over on the couch. “I saved you the good one.”"
        : passed
          ? "Yuri nods. “More for me.”"
          : coffee
            ? "You make two coffees. Sal walks out. Yuri sits on the sofa. “You remembered how I take it.”"
            : sleep
              ? "You fall asleep and wake to the smell of rain."
              : dinner
                ? "You cook dinner and sit with Yuri. “Save me some of that.”"
                : stillHere
                  ? "Yuri nods. “You can say that again.”"
                  : "The room falls quiet."),
    after: "",
    minutes: 10,
    costs: [],
    call: "",
    does: sleep ? [{ kind: "rest", hours: 8 }] : [],
    hands: [],
    faces: [],
    check: null,
    offer: "none",
    met: [],
    noticed: [],
    unsaid: false,
    story: null,
    job: null,
    notes:
      coffee || dinner || stillHere || joining || passed || evening
        ? {
            where: "Zero’s container",
            with:
              together || cards || talking || (picture && !four)
                ? ["yuri_pastrana", "sal_ozturk"]
                : ["yuri_pastrana"],
            view: { at: "x3", speaker: { kind: "contact", id: "yuri_pastrana" } },
          }
        : { where: "at home" },
    people: { remember: [], warmer: [], settled: [], numbers: [] },
  };
}
