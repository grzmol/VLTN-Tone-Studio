import type { ReactNode } from "react";
import { LayersIcon, PowerIcon } from "lucide-react";
import { profileFor } from "@shared/devices";
import stageUrl from "@/assets/backdrops/stage.webp";
import floorUrl from "@/assets/textures/floor.webp";
import { AmpHead, AmpPanel, Cab, Capture, Dial, artFor, isUserIrFxid, knobsForBlock, modelTitle, paramTitle, voicingOf } from "@/components/gear";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { useDevice } from "@/state/device";
import { snapToneReplacesAmpCab } from "@/state/device-model";
import type { PresetState } from "@/state/device-types";
import { editEnabled, editParam } from "./edits";
import { ampCab } from "./order";
import { BoardHead, ModelButton } from "./Pedalboard";
import { useRig } from "./rig-store";
import { snapToneName } from "./snaptone";

/** Stands the gear on the stage floor: bottom-aligned in the space above the strip, with a contact shadow. */
function Floor({ children }: { children: ReactNode }) {
  // a size container: the gear inside is sized from the room that is really left (cqw/cqh), not from the window
  return (
    <div className="relative flex min-h-0 w-full flex-1 items-end justify-center pb-3 [container-type:size]">
      <span aria-hidden className="absolute bottom-1.5 left-1/2 h-5 w-[78%] max-w-[520px] -translate-x-1/2 rounded-[50%] bg-black/75 blur-md" />
      {children}
    </div>
  );
}

const sentence = (t?: string) => (t ? t.charAt(0) + t.slice(1).toLowerCase() : "");

/** Amp head and cabinet side by side on the stage backdrop. */
/** NS index and state: on the GP-5 family an engaged NS replaces the amp and cab (the GP-200 family has no NS block, the GP-150's plays in series). */
function nsOf(preset: PresetState): { ns: number; nsOn: boolean } {
  const ns = profileFor(preset.device).blocks.indexOf("NS");
  return { ns, nsOn: ns >= 0 && snapToneReplacesAmpCab(preset.device) && preset.blocks[ns].enabled };
}

export function AmpCabView({ preset, readOnly }: { preset: PresetState; readOnly: boolean }) {
  const { amp: a, cab: c } = ampCab(preset.device);
  const amp = preset.blocks[a];
  const cab = preset.blocks[c];
  const selected = useRig((s) => s.selected);
  const userIRs = useDevice((s) => s.userIRs);
  const snapTones = useDevice((s) => s.snapTones);
  // GP-200 family: a SnapTone in slots 0-4 plays in AMP
  const capture = artFor(amp) === "capture";
  const ampName = capture ? snapToneName(amp, snapTones, preset.device) : modelTitle(amp);
  const isIR = isUserIrFxid(cab.fxid);
  const usedIRs = userIRs?.filter((s) => s.name.trim() !== "").length;
  const cabKnobs = knobsForBlock(cab);
  const cabVol = cabKnobs.find((k) => /^vol/i.test(k.label));
  // The cab's other params (GP-200: low and high cut) stand beside it
  const cabMore = cabKnobs.filter((k) => k !== cabVol);
  const voicing = voicingOf(amp.model?.type);
  const { nsOn } = nsOf(preset);
  const cabArt = (
    <Cab large name={modelTitle(cab)} ir={isIR} origin={cab.model?.origin} match={{ name: ampName, origin: amp.model?.origin, type: amp.model?.type }} className={cn("relative", cabMore.length ? "w-[min(calc(100cqw-170px),calc(100cqh*1.05),520px)]" : "w-[min(100cqw,calc(100cqh*1.05),520px)]", "drop-shadow-[0_20px_28px_rgb(0_0_0/0.65)]", !cab.enabled && "saturate-[.2] brightness-50")} />
  );
  return (
    <section
      aria-label="Amp and cab"
      className="relative mx-7 my-3.5 flex min-h-0 flex-1 flex-col gap-3.5 overflow-hidden rounded-xl bg-[#0a090c] bg-cover bg-center bg-no-repeat px-6 pt-[18px] pb-5 shadow-[inset_0_0_0_1px_var(--glass-edge),inset_0_1px_0_rgb(255_255_255/0.07)] [@media(max-height:820px)]:my-2.5 [@media(max-height:820px)]:gap-2.5 [@media(max-height:820px)]:py-3"
      style={{ backgroundImage: `url(${stageUrl})` }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[39%] bg-[length:560px] opacity-80 mix-blend-soft-light [mask-image:linear-gradient(to_bottom,transparent,#000_35%)]"
        style={{ backgroundImage: `url(${floorUrl})` }}
      />
      <BoardHead
        title="Amp & cab"
        hint={
          nsOn
            ? "NS is on, so the SnapTone replaces the amp and cab. Their settings stay in the preset."
            : `The amp's controls stay in the strip below. Pick a cab or one of your ${profileFor(preset.device).userIr.slots} User IR slots.`
        }
      />
      <div className={cn("relative grid min-h-0 flex-1 grid-cols-2", readOnly && "opacity-70", nsOn && "saturate-[.4]")}>
        <div className="flex min-h-0 flex-col items-center gap-3.5 px-6 py-1 [@media(max-height:820px)]:gap-2.5" onPointerDownCapture={() => useRig.getState().select(a)}>
          <div className="flex w-full max-w-[420px] items-center gap-3.5">
            <span className="text-sm font-semibold text-silkscreen-2">Amp</span>
            <ModelButton block={amp} label={ampName} selected={selected === a} disabled={readOnly} className="flex-1" />
          </div>
          <Floor>
          {capture ? (
            <Capture
              name={ampName}
              block={amp.code}
              on={amp.enabled}
              interactive
              disabled={readOnly}
              onToggleOn={(on) => editEnabled(a, on)}
              className={cn("relative w-[min(60cqw,calc(100cqh*0.62),210px)] drop-shadow-[0_20px_28px_rgb(0_0_0/0.65)]", !amp.enabled && "saturate-[.2] brightness-50")}
            />
          ) : (
            <AmpHead
              name={ampName}
              type={amp.model?.type}
              origin={amp.model?.origin}
              on={amp.enabled}
              knobs={knobsForBlock(amp)}
              interactive
              disabled={readOnly}
              onKnobChange={(id, v) => editParam(a, Number(id), v)}
              className={cn("relative w-[min(100cqw,calc(100cqh*2.05),820px)] drop-shadow-[0_20px_28px_rgb(0_0_0/0.65)]", !amp.enabled && "saturate-[.2] brightness-50")}
            />
          )}
          </Floor>
          <div className="mt-auto flex w-full max-w-[440px] items-center gap-3 rounded-pill bg-[rgb(10_10_12/0.66)] px-2.5 py-1.5 text-xs">
            {voicing && <Badge variant="outline">{sentence(voicing)}</Badge>}
            <span className="min-w-0 truncate text-silkscreen-3">{amp.model?.origin ? `Modeled on ${amp.model.origin}` : ampName}</span>
            <span className="grow" />
            <Switch checked={amp.enabled} disabled={readOnly} onCheckedChange={(on) => editEnabled(a, on)} aria-label="Amp on" />
          </div>
        </div>
        <div className="flex min-h-0 flex-col items-center gap-3.5 px-6 py-1 [@media(max-height:820px)]:gap-2.5" onPointerDownCapture={() => useRig.getState().select(c)}>
          <div className="flex w-full max-w-[420px] items-center gap-3.5">
            <span className="text-sm font-semibold text-silkscreen-2">Cab</span>
            <ModelButton block={cab} selected={selected === c} disabled={readOnly} className="flex-1" />
          </div>
          <Floor>
          {cabMore.length ? (
            <div className="flex items-end gap-3">
              {cabArt}
              <div className="flex flex-col gap-1.5 pb-1">
                {cabMore.map((k) => (
                  <Dial
                    key={k.id}
                    label={paramTitle(k.label)}
                    ariaLabel={`${modelTitle(cab)} ${paramTitle(k.label)}`}
                    value={k.value}
                    spec={k}
                    size={32}
                    layout="row"
                    color="var(--block-cab)"
                    disabled={readOnly}
                    onChange={(v) => editParam(c, Number(k.id), v)}
                  />
                ))}
              </div>
            </div>
          ) : (
            cabArt
          )}
          </Floor>
          <div className="mt-auto flex w-full max-w-[440px] items-center gap-3 rounded-pill bg-[rgb(10_10_12/0.66)] px-2.5 py-1.5 text-xs">
            <ToggleGroup
              type="single"
              value={isIR ? "ir" : "factory"}
              disabled={readOnly}
              aria-label="Cab source"
              onValueChange={(v) => {
                if (!v || (v === "ir") === isIR) return;
                useRig.getState().select(c);
                useRig.getState().openPicker({ block: c, tab: v === "ir" ? "User IR" : "factory" });
              }}
            >
              <ToggleGroupItem value="factory">Factory cabs</ToggleGroupItem>
              <ToggleGroupItem value="ir">{usedIRs ? `User IRs (${usedIRs})` : "User IRs"}</ToggleGroupItem>
            </ToggleGroup>
            <span className="grow" />
            {cabVol && (
              <Dial
                layout="row"
                size={40}
                label="Volume"
                ariaLabel={`${modelTitle(cab)} Volume`}
                value={cabVol.value}
                spec={cabVol}
                color="var(--block-cab)"
                disabled={readOnly}
                onChange={(v) => editParam(c, Number(cabVol.id), v)}
              />
            )}
            <Switch checked={cab.enabled} disabled={readOnly} onCheckedChange={(on) => editEnabled(c, on)} aria-label="Cab on" />
          </div>
        </div>
      </div>
    </section>
  );
}

/** The current amp's control surface, always in reach at the bottom of the Rig. Dimmed while NS replaces it. */
export function AmpStrip({ preset, readOnly }: { preset: PresetState; readOnly: boolean }) {
  const { amp: a } = ampCab(preset.device);
  const amp = preset.blocks[a];
  const { ns, nsOn } = nsOf(preset);
  const snapTones = useDevice((s) => s.snapTones);
  const name = artFor(amp) === "capture" ? snapToneName(amp, snapTones, preset.device) : modelTitle(amp);
  return (
    <section aria-label={nsOn ? "Amp controls, replaced by SnapTone" : "Amp controls"} className={cn("relative mx-7 mt-2.5 mb-3.5", readOnly && "opacity-70")}>
      <span className="absolute -top-[18px] left-2 z-[1] text-xs font-medium text-silkscreen-3">Amp, {name}</span>
      <div className="absolute -top-[22px] right-1.5 z-[1] flex gap-1.5">
        {nsOn ? (
          <Button variant="secondary" size="sm" disabled={readOnly} onClick={() => editEnabled(ns, false)}>
            <PowerIcon className="size-3.5" aria-hidden />
            Turn NS off
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            disabled={readOnly}
            onClick={() => {
              useRig.getState().select(a);
              useRig.getState().openPicker({ block: a });
            }}
          >
            <LayersIcon className="size-3.5" aria-hidden />
            Change amp
          </Button>
        )}
      </div>
      {nsOn && (
        <span className="absolute top-1/2 left-1/2 z-[1] -translate-x-1/2 -translate-y-1/2 rounded-pill bg-well px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap text-block-ns shadow-[inset_0_0_0_1px_var(--block-ns)]">
          The SnapTone replaces the amp and cab while NS is on
        </span>
      )}
      <AmpPanel
        name={name}
        type={amp.model?.type}
        origin={amp.model?.origin}
        on={amp.enabled}
        knobs={knobsForBlock(amp)}
        interactive
        disabled={readOnly}
        onKnobChange={(id, v) => editParam(a, Number(id), v)}
        onToggleOn={(on) => editEnabled(a, on)}
        className={cn("w-full drop-shadow-[0_14px_30px_rgb(0_0_0/0.55)]", nsOn && "saturate-0 brightness-[.4]")}
      />
    </section>
  );
}
