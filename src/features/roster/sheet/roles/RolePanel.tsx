import { Cyberdeck } from "./Cyberdeck";
import { Garage } from "./Garage";
import type { Props } from "./Stage";
import { Armory } from "./Armory";
import { Medkit } from "./Medkit";
import { Workshop } from "./Workshop";
import { Stories } from "./Stories";
import { Service } from "./Service";
import { Gigs } from "./Gigs";
import { Network } from "./Network";
import "./roles.css";
import "./equipment.css";

export default function RolePanel({ file }: Props) {
  switch (file.data.character.role) {
    case "netrunner":
      return <Cyberdeck file={file} />;
    case "nomad":
      return <Garage file={file} />;
    case "solo":
      return <Armory file={file} />;
    case "medtech":
      return <Medkit file={file} />;
    case "tech":
      return <Workshop file={file} />;
    case "media":
      return <Stories file={file} />;
    case "lawman":
      return <Service file={file} />;
    case "rockerboy":
      return <Gigs file={file} />;
    case "fixer":
      return <Network file={file} />;
    default:
      return null;
  }
}
