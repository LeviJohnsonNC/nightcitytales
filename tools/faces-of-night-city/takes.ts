import type { SupportedTake } from "./neck";
import { gio } from "./gio";
import { merle } from "./merle";
import { harlan } from "./harlan";
import { ilsa, ilsaSeated } from "./ilsa";
import { tavi } from "./tavi";
import { gioAlt, lenora } from "./club";
import { merleAlt, winnie } from "./rail";
import { olin, zuzu } from "./rinkside";
import { harlanAlt, inez, ayu } from "./park";
import { kit, kitSeated } from "./kit";
import { tallyTakes } from "./tally";
import { dinhTakes } from "./dinh";
import { rosalindTakes } from "./rosalind";
import { yuriTakes } from "./yuri";
import { anaTakes } from "./ana";
import { boroTakes } from "./boro";
import { meilingTakes } from "./meiling";
import { regTakes } from "./reg";
import { nessTakes } from "./ness";
import { priyaTakes } from "./priya";

export const takes: Record<string, SupportedTake> = {
  ...priyaTakes,
  ...nessTakes,
  ...regTakes,
  ...meilingTakes,
  ...boroTakes,
  ...anaTakes,
  ...yuriTakes,
  ...rosalindTakes,
  ...dinhTakes,
  ...tallyTakes,
  kit,
  "kit-2": kitSeated(),
  "kit-3": kitSeated(true),
  ayu: ayu(),
  "ayu-day": ayu(false, true),
  "ayu-alt": ayu(true),
  "ayu-alt-day": ayu(true, true),
  inez: inez(),
  "inez-alt": inez(true),
  "harlan-alt": harlanAlt(),
  "harlan-alt-day": harlanAlt(true),
  zuzu: zuzu(),
  "zuzu-alt": zuzu(true),
  olin: olin(),
  "olin-alt": olin(true),
  "merle-alt": merleAlt,
  winnie: winnie(),
  "winnie-alt": winnie(true),
  "gio-alt": gioAlt,
  lenora: lenora(),
  "lenora-alt": lenora(true),
  tavi: tavi(),
  "tavi-alt": tavi(true),
  gio,
  ilsa,
  "ilsa-2": ilsaSeated(),
  "ilsa-3": ilsaSeated(true),
  merle,
  harlan: harlan(),
  "harlan-day": harlan(true),
};
