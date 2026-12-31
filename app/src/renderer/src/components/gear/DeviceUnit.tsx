import { profileFor, type DeviceKey } from "@shared/devices";
import { useGearPicture } from "./render3d/pictures";
import type { GearSpec } from "./render3d/spec";
import { UNIT_LAYOUTS } from "./unit-layouts";

function unitSpec(device: DeviceKey): GearSpec {
  const { name, blocks, slotLabel } = profileFor(device);
  return { kind: "unit", name, slot: slotLabel(0), blocks: [...blocks], ...UNIT_LAYOUTS[device] };
}

export function DeviceUnit({ device, className }: { device: DeviceKey; className?: string }) {
  const picture = useGearPicture(unitSpec(device), true);
  return picture && <img src={picture.full || picture.thumb} alt="" className={className} draggable={false} />;
}
