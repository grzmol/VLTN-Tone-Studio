import { profileFor, type DeviceKey } from "@shared/devices";
import { useGearPicture } from "./render3d/pictures";
import type { GearSpec } from "./render3d/spec";

const PER_ROW = 4;

/** A simplified likeness of the pedal: its name on the screen and as many footswitches as it has. */
function unitSpec(device: DeviceKey): GearSpec {
  const { name, footswitches, blocks } = profileFor(device);
  const columns = Math.min(PER_ROW, footswitches);
  const rows = Math.ceil(footswitches / PER_ROW);
  const isFloorboard = columns > 2;
  return { kind: "unit", name, blocks: [...blocks], footswitches, columns, w: isFloorboard ? 76 + columns * 58 : 118, h: isFloorboard ? 132 + rows * 40 : 190 };
}

export function DeviceUnit({ device, className }: { device: DeviceKey; className?: string }) {
  const picture = useGearPicture(unitSpec(device), true);
  return picture && <img src={picture.full || picture.thumb} alt="" className={className} draggable={false} />;
}
