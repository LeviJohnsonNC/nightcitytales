import { type MapProps, useCityMap } from "./useCityMap";

export function MapButton(props: MapProps) {
  const { pin, dialog } = useCityMap(props);
  return (
    <>
      {pin}
      {dialog}
    </>
  );
}
