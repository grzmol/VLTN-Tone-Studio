import type { ReactNode } from "react";
import { RIG_BACKGROUNDS } from "@shared/host/app";
import { SCENES } from "@/components/gear/scenes";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { useAppSettings } from "@/screens/device/settings-store";
import { notifyError } from "@/app/notify";

/** The place the gear stands in, picked in the Rig or in Settings. */
export function Scene({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const background = useAppSettings((s) => s.settings.rigBackground);
  return (
    <section
      aria-label={label}
      className={cn(
        "relative mx-7 my-3.5 flex min-h-0 flex-1 flex-col gap-3.5 overflow-hidden rounded-xl bg-[#141210] bg-cover bg-bottom bg-no-repeat px-6 pt-[18px] pb-5 shadow-[inset_0_0_0_1px_var(--glass-edge),inset_0_1px_0_rgb(255_255_255/0.12)] [@media(max-height:820px)]:my-2.5 [@media(max-height:820px)]:gap-2.5 [@media(max-height:820px)]:py-3",
        className,
      )}
      style={{ backgroundImage: `url(${SCENES[background].url})` }}
    >
      {children}
    </section>
  );
}

export function ScenePicker({ className, hasPictures }: { className?: string; hasPictures?: boolean }) {
  const background = useAppSettings((s) => s.settings.rigBackground);
  const loaded = useAppSettings((s) => s.loaded);
  return (
    <ToggleGroup
      type="single"
      size="sm"
      value={background}
      disabled={!loaded}
      aria-label="Rig background"
      spacing={hasPictures ? 2 : undefined}
      className={cn(hasPictures && "h-auto bg-transparent p-0 shadow-none", className)}
      onValueChange={(v) => {
        const rigBackground = RIG_BACKGROUNDS.find((b) => b === v);
        if (rigBackground)
          void useAppSettings
            .getState()
            .patch({ rigBackground })
            .catch((e) => notifyError("Couldn't save the Rig background", e));
      }}
    >
      {RIG_BACKGROUNDS.map((b) => (
        <ToggleGroupItem
          key={b}
          value={b}
          className={cn(hasPictures && "h-[84px] w-[140px] items-end justify-start rounded-xl bg-cover bg-bottom px-3 pb-2 font-semibold text-white [text-shadow:0_1px_5px_#000] hover:text-white data-[state=on]:bg-cover data-[state=on]:text-white data-[state=on]:shadow-[0_0_0_2.5px_#fff]")}
          style={hasPictures ? { backgroundImage: `url(${SCENES[b].url})` } : undefined}
        >
          {SCENES[b].label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
