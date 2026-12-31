import { PresetCover } from "@/components/write/PresetCover";
import { useDevice, usePedalName } from "@/state/device";

/** The gear of the preset the pedal plays now. It follows the cues that recall another preset. */
export function PedalScene() {
  const preset = useDevice((s) => s.preset);
  const pedal = usePedalName();
  if (!preset) return null;
  return (
    <section aria-label={`Playing on the ${pedal}`} className="relative overflow-hidden rounded-xl">
      <PresetCover summary={preset} className="absolute inset-0" />
      <div className="absolute inset-x-6 top-5 [text-shadow:0_1px_8px_rgb(0_0_0/0.8)]">
        <h2 className="truncate text-[22px] leading-tight font-semibold">{preset.name}</h2>
        <p className="text-sm text-silkscreen-2">Playing on the {pedal}</p>
      </div>
    </section>
  );
}
