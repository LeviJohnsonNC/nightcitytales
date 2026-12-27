// Synthetic exchanges for the contact portraits. Loaded only in the Life fixture.
export const fixers = {
  tally: [
    "g6",
    "Velvet alcove",
    'Marcus "Tally" Oyelaran',
    "You said three. I heard two. Run that last one by me.",
  ],
  dinh: [
    "g6",
    "Velvet alcove",
    "Dinh Bao Tran",
    "Tea’s getting cold. Start with the part you left out.",
  ],
  rosalind: [
    "g6",
    "Velvet alcove",
    "Rosalind Achebe",
    "Take my chair. The door sticks from that side.",
  ],
  yuri: ["g6", "Velvet alcove", "Yuri Pastrana", "Two names? Hell, I’ve got a dozen. Pick one."],
} as const;

export const ripperdocs = {
  ana: ["a14", "Surgery", "Dr. Ana Sørenson", "Turn a little. There. Now tell me what you heard."],
  boro: ["a14", "Surgery", 'Boro "Two-Thumbs" Kalinić', "You want me to fix it or teach you how?"],
  meiling: ["a14", "Surgery", "Meiling Zhou", "Hold that thought. I like the quiet bit."],
  reg: ["a14", "Surgery", "Reg Amankwah", "Pull up a chair. Tell me in your own time."],
  ness: ["a14", "Surgery", "Dr. Halvor Ness", "I can wait. The light takes a moment."],
  priya: [
    "a14",
    "Surgery",
    "Priya Raghunathan",
    "The long version, please. I’ve got fresh coffee.",
  ],
} as const;
