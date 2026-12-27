import { Form, type Outfit, sideList } from "./form";
import { jacket } from "./jacket";
import { sleeve } from "./sleeve";
import { details } from "./details";
import { lower } from "./lower";
import { shaded } from "./occlusion";

export function clothingMesh(outfit: Outfit) {
  const form = new Form(outfit);
  lower(form);
  const coat = jacket(form);
  details(form, coat);
  for (const s of sideList) sleeve(form, s);
  return shaded(form.finish());
}
