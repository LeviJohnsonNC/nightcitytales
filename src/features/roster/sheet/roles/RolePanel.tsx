import type { ComponentType } from "react";
import type { RoleTab } from "./tab";
import { Cyberdeck } from "./Cyberdeck";
import { Garage } from "./Garage";
import { type Props } from "./stageModel";
import { Armory } from "./Armory";
import { Medkit } from "./Medkit";
import { Workshop } from "./Workshop";
import { Stories } from "./Stories";
import { Service } from "./Service";
import { Gigs } from "./Gigs";
import { Network } from "./Network";
import { Team } from "./Team";
import "./roles.css";
import "./equipment.css";

const views: Record<RoleTab, ComponentType<Props>> = {
  Cyberdeck,
  Team,
  Network,
  Gigs,
  Stories,
  Service,
  Garage,
  Armory,
  Medkit,
  Workshop,
};

export default function RolePanel({ file, tab }: Props & { tab: RoleTab }) {
  const View = views[tab];
  return <View file={file} />;
}
