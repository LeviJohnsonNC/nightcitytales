import { Cyberdeck } from "./Cyberdeck";
import { Garage } from "./Garage";
import type { Props } from "./Stage";
import "./roles.css";

export default function RolePanel({ file }: Props) {
  switch (file.data.character.role) {
    case "netrunner":
      return <Cyberdeck file={file} />;
    case "nomad":
      return <Garage file={file} />;
    default:
      return null;
  }
}
