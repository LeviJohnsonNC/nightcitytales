import { Cyberdeck } from "./Cyberdeck";
import { Garage } from "./Garage";
import type { Props } from "./Stage";
import { Armory } from "./Armory";
import { Medkit } from "./Medkit";
import { Workshop } from "./Workshop";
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
    default:
      return null;
  }
}
