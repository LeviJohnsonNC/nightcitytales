/** What whoever comes round says there. About the room, themselves and nothing else: never a
 * number, never a secret, and never anything that is supposed to have happened. */
import type { Taste, Use } from "@/engine/homeRoom";

type Lines = readonly string[];
/** The first thing out of them, for the people the city knows by name. */
export const HELLO: Record<string, Lines> = {
  "ilsa-braun": [
    "You said the hour. It is the hour.",
    "Good evening. I brought nothing breakable.",
  ],
  "marcus-tally-oyelaran": [
    "Look at this! You let me in and everything.",
    "Don't get up. Well, get up.",
  ],
  "dinh-bao-tran": ["Two exits. Good.", "Forty seconds from the street. You should know that."],
  "rosalind-achebe": ["How charming. No, I mean it.", "I told the driver an hour. He knows I lie."],
  "yuri-pastrana": ["Family! Where's the bottle?", "Who parks like that on your street? Me. I do."],
  "kit-mwangi": [
    "Okay, okay, okay. Show me everything.",
    "Your building's network is so bad. I love it.",
  ],
  "dr-ana-srenson": [
    "I'm not here to look at your arm. How is your arm?",
    "Is there somewhere to sit?",
  ],
  "boro-two-thumbs-kalinic": ["Ha! You live somewhere!", "I wiped my hands. Mostly."],
  "meiling-zhou": ["Let me look at it first. Then you.", "Good evening. Who does your lighting?"],
  "reg-amankwah": [
    "Nice, nice. I closed up early for this.",
    "I got lost twice and made three friends.",
  ],
  "dr-halvor-ness": ["You are punctual. Few are.", "I have an hour. That is a compliment."],
  "priya-raghunathan": ["If anybody asks, I'm on a break.", "Point me at a chair."],
  "odalys-kimura": [
    "You have kept it clean. I notice these things.",
    "I took my shoes off. You may thank me.",
  ],
  "bern-halloran": [
    "Sorry. Am I early? I'm early. Sorry.",
    "Your stairs are worse than mine. Thank God.",
  ],
  "ma-tsatsu": [
    "You're thin. Have you eaten? You haven't eaten.",
    "Come here. Let me look at you.",
  ],
  "emeka-duarte": [
    "I have not logged this visit. I want you to know that.",
    "Good evening. Is that door frame original?",
  ],
  "verity-nakashima": ["Lovely. I saw nothing on the way up.", "What a quiet floor. Well done."],
  "sal-ozturk": [
    "Somebody else's place for once! Who's pouring?",
    "I left the bar with my cousin. Pray for it.",
  ],
  "teodora-teo-vasquez": [
    "I parked on the sidewalk. Ten minutes. Maybe an hour.",
    "Hey, you. You look awful. Sit down.",
  ],
  "nnamdi-cole": [
    "No blood on the floor. That's a good start.",
    "I brought an appetite and terrible music.",
  ],
  "sasha-bright-ito": [
    "What is this, a library? Put something ON.",
    "I only broke one thing on the way in.",
  ],
  "wren-kovalenko": [
    "Hi. Your door sensor's wired backwards.",
    "I was going to text. Then I was here.",
  ],
  "beniamino-benny-sarto": [
    "Come here. No, a proper one.",
    "I didn't bring food. Fine, I brought food.",
  ],
  "halima-osei": [
    "I read your lease in the elevator. We'll talk.",
    "One evening without a contract. That's all I ask.",
  ],
  "corrado-razor-villanueva": [
    "I came alone. Remember that I did.",
    "Nobody laughs in here. Good. Nice place.",
  ],
  "song-ha-eun": ["Thank you for having me. I do mean that.", "What a sensible room."],
  "deacon-ferris": ["Peace on this house.", "Thank you for opening the door. Most don't."],
  "mirela-ionescu": [
    "Darling. Pour me something and lie to me.",
    "I'm off the clock. I had to look up how.",
  ],
  "tobias-kanu": [
    "This is a social call. I'm told I should say so.",
    "I knew the address. Try not to mind.",
  ],
  "lark-ferreira": ["Knock knock! I didn't need to, but I did.", "Is this what inside looks like?"],
  "juno-adeyemi": [
    "Hey. I've got ninety minutes. Maybe more.",
    "You kept a place this long. Look at you.",
  ],
  "kasimir-wolde": [
    "Off the record. My recorder's in the car. Check.",
    "You let me in. That's braver than you think.",
  ],
  "nadia-sirko": ["Hi. It's just me tonight.", "I almost didn't come. Then I did."],
  "emil-onobrakpeya": ["I brought a screwdriver. Out of habit.", "It's good to see you. It is."],
  "sunny-okafor": ["THERE you are!", "I had three parties tonight. I picked this."],
  "vero-lindqvist": ["Nothing loaded in here? Then hello.", "I can stay a while. I checked."],
  "rogue-amendiares": ["I don't do house calls. Don't tell anybody.", "So this is where you hide."],
  "wakako-okada": [
    "Such a lot of stairs for an old woman.",
    "I accept your hospitality. Do not waste it.",
  ],
  "sebastian-padre-ibarra": [
    "Bless this house, and whoever pays for it.",
    "A home. That is not a small thing.",
  ],
  "dakota-smith": [
    "Walls all the way round. I'll manage.",
    "The road'll still be there in an hour.",
  ],
  "regina-jones": [
    "I'm not working. I'm never not working.",
    "Nice place. Who else knows about it?",
  ],
  "guadalupe-mama-welles": [
    "There you are. Come here. Let me see you.",
    "Look at this floor. Do you own a broom?",
  ],
};
/** For anybody else, by what they are to the player. */
export const HELLO_ALL: Record<string, Lines> = {
  fixer: ["No business. Well. No business yet."],
  ripperdoc: ["I'm off shift. Don't show me anything."],
  landlord: ["This isn't an inspection. It's a bit of one."],
  friend: ["Hey. Move over."],
  enemy: ["Truce. Until I finish my drink."],
  old_flame: ["Hi. This is strange. Hi."],
  met: ["So this is you.", "You meant it, then. I wasn't sure you meant it.", "Nice. Lived in."],
};
/** On the way out: a good evening, and one that was only an evening. */
export const BYE: Record<"good" | "fair", Lines> = {
  good: [
    "That was a good one. Same again?",
    "I don't want to go. I'm going.",
    "Best night I've had in a while. Don't quote me.",
    "I'd forgotten people do this.",
  ],
  fair: [
    "I should get back.",
    "Early start. Thanks for having me.",
    "Right. That's me.",
    "I'll let you get on.",
  ],
};
export const BED: Lines = ["I'll let myself out.", "Go on. Sleep. I know the way."];
export const ALL_YOURS: Lines = ["All yours.", "I was getting up anyway.", "Your house."];

/** Something of the sort they like best. */
export const LIKED: Record<Taste, Lines> = {
  music: [
    "You have music. Thank God, you have music.",
    "This is the good stuff. Where did you find it?",
  ],
  green: ["Is that alive? It's really alive?", "Somebody's been watering this. You?"],
  books: ["Paper. Actual paper.", "I'm going to read all of these. Not tonight. But all."],
  art: ["Oh. Now that I like.", "You chose this. That tells me a lot."],
  food: ["You could feed people in here.", "Do you cook? You could cook."],
  games: ["I'm going to beat you at that.", "Oh, you've got one. I'm never leaving."],
  machines: ["Look at that. Who looks after it?", "I want to take it apart. I won't. I want to."],
  old: ["They don't make these. They haven't for a long time.", "That's older than the building."],
  comfort: [
    "That looks like the best seat in the city.",
    "I could fall asleep just looking at that.",
  ],
  light: ["It's the light. That's what it is. It's good in here.", "I want to live in this color."],
  arms: ["Tasteful. I mean it. Tasteful.", "And you keep it clean. Good."],
  animals: ["Hello, you. Aren't you something.", "I could watch that all night."],
  stories: [
    "Go on. What's the story with this one?",
    "I heard about this. I didn't think you'd kept anything.",
  ],
};
/** A trophy, from somebody who is only being nosy. */
export const TROPHY: Lines = [
  "What's this? No, wait. Do I want to know?",
  "You kept it. Of course you kept it.",
  "Everybody else has a plant. You have this.",
  "I'm not going to ask.",
];
/** The place itself, by how far it has come. */
export const PLACE: readonly Lines[] = [
  ["It's got a roof. I'll say that for it.", "When are you moving in? Oh."],
  ["It's getting there.", "I've seen worse. I've lived in worse."],
  [
    "This is nice, you know. It's a proper place.",
    "It smells like somebody lives here. In a good way.",
  ],
  ["You've got an eye. Who knew?", "I'd stay here. If you asked."],
  ["All right, now I'm jealous.", "What do you do again? For this?"],
  ["I should have dressed up.", "I'm afraid to touch anything."],
];
export const BOXES: Lines = [
  "You know those boxes open, right?",
  "Still in boxes? I'll pretend I didn't see.",
];
export const MESS: Lines = ["Is that trash, or is it a look?", "I'm stepping round that."];
export const NO_SEAT: Lines = ["I'll stand. It's fine. I like standing.", "One chair. Bold."];
export const PET: Record<"cat" | "dog", Lines> = {
  cat: [
    "And who are you? Who are YOU?",
    "It's looking at me. Did I pass?",
    "I'm not a cat person. Look at its face, though.",
  ],
  dog: [
    "Does it bite? Does it have teeth?",
    "You built it a bed. It's a robot. That's lovely.",
    "It likes me! It's wagging something.",
  ],
};
/** The player starting on something, with somebody there to see it. */
export const TOGETHER: Partial<Record<Use, Lines>> = {
  sit: ["Shove up.", "This is the bit I like."],
  watch: ["Don't tell me what happens.", "Oh, not this one. Fine. This one."],
  dance: ["Oh, we're doing this!", "I don't dance. Watch me not dance."],
  play: ["Play the loud one.", "You're good. Why didn't you say you were good?"],
  keys: ["Do you take requests?", "Keep going. Don't stop there."],
  cook: [
    "Is that for me? Tell me that's for me.",
    "It smells incredible. What is it? Don't tell me.",
  ],
  eat: ["Give me some of that.", "One more. I'm not counting."],
  drink: ["Go on, then. One.", "To whatever this is."],
  game: ["My go. My go. It's my go.", "Your left! Your OTHER left!"],
  punch: ["Remind me not to owe you money.", "Keep your elbow in."],
  fortune: ["Ask her about me.", "She says that to everybody."],
  record: ["Am I on? Don't put me on.", "You've got a voice for this."],
  soak: ["I'll be over here. Looking at the wall."],
  fuss: ["You two are ridiculous."],
};
/** What they join in with by coming over to watch, where there is nowhere for two. */
export const JOINS: ReadonlySet<Use> = new Set(Object.keys(TOGETHER) as Use[]);

/** A few words together: them, then you, and on. */
export const CHATS: Record<string, readonly Lines[]> = {
  fixer: [
    [
      "You ever think about doing something else?",
      "No. You?",
      "Every day. Around nine. Then the phone rings.",
    ],
    ["Know what I like about this? Nobody's paying me.", "I could start.", "Don't you dare."],
    ["People ask me about you.", "What do you tell them?", "That it'll cost them."],
  ],
  ripperdoc: [
    ["Are you sleeping?", "Sometimes.", "That's not one of the answers."],
    [
      "I look at people and see the parts. Do you know how tiring that is?",
      "Look at the wall.",
      "Bad wiring.",
    ],
    ["Do me a favor. Stay out of my chair this month.", "I'll try.", "Try harder than that."],
  ],
  landlord: [
    ["You hear the pipes at night?", "Every night.", "That means they're working."],
    ["Do you know how many people ask me in? In a year?", "How many?", "You're the first."],
    ["I won't say anything about the walls.", "Thanks.", "I'm thinking it, though."],
  ],
  friend: [
    ["You'd tell me, right? If it was bad?", "Sure.", "That was too quick."],
    [
      "Remember when all we had was a crate and a radio?",
      "It was a good crate.",
      "It was a GREAT crate.",
    ],
    ["I worry about you.", "I know.", "Good. As long as you know."],
  ],
  enemy: [
    [
      "I had a speech ready, once. For you.",
      "Was it good?",
      "It was very good. I've forgotten it.",
    ],
    ["This doesn't make us friends.", "No.", "Is there any more of that?"],
  ],
  old_flame: [
    ["You still do that. With your face.", "Do what?", "Nothing. That."],
    ["We'd have killed each other.", "Probably.", "It would've been a nice apartment, though."],
    ["Are you happy? You don't have to answer.", "Ask me tomorrow.", "I always did ask too early."],
  ],
  met: [
    ["I don't usually do this. Go to people's houses.", "Me neither.", "It's your house."],
    [
      "What do you do? No. Don't. I like not knowing.",
      "Fair enough.",
      "It's something bad, isn't it?",
    ],
    ["Everybody I know lives on a screen.", "And you came out for this?", "I came out for this."],
  ],
};
export const KNOCKS: Lines = ["Somebody's knocking.", "There's somebody at the door."];
/** What they are to the player, on a card. */
export const IS: Record<string, string> = {
  fixer: "Your fixer",
  ripperdoc: "Your ripperdoc",
  landlord: "Your landlord",
  friend: "Your friend",
  enemy: "Your enemy, once",
  old_flame: "Your old flame",
  met: "Somebody you met",
};
export const feels = (disposition: number) =>
  disposition >= 3 ? "Devoted to you" : disposition === 2 ? "Close to you" : "Likes you";
/** What to call somebody across a room: what everybody calls them, and a doctor is a doctor. */
export const shortName = (name: string) => {
  const known = /"([^"]+)"/.exec(name)?.[1];
  const [first, ...rest] = name.replace(/"[^"]*"\s*/g, "").split(" ");
  if (known) return known === "Mama" ? `Mama ${rest.at(-1)}` : known;
  return /^(dr|mr|ms|ma)\.?$/i.test(first!) && rest.length ? `${first} ${rest.at(-1)}` : first!;
};
