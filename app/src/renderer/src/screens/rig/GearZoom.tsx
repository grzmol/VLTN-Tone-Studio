import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon, LayersIcon, ZoomInIcon, ZoomOutIcon } from "lucide-react";
import { profileFor } from "@shared/devices";
import { Cab, Dial, GearFor, artFor, isUserIrFxid, knobsForBlock, modelTitle, moreControls, paramTitle, type GearArt } from "@/components/gear";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useDevice } from "@/state/device";
import type { BlockState, PresetState } from "@/state/device-types";
import { editEnabled, editParam } from "./edits";
import { ampCab, groupOf } from "./order";
import { useRig } from "./rig-store";
import { snapToneName } from "./snaptone";

const CONTROLS = "button,input,[role=slider],[role=switch]";

/** What the button that changes this block's model is called. */
export function changeLabel(block: Pick<BlockState, "code" | "fxid">): string {
  const art = artFor(block);
  return art === "capture" ? "Change SnapTone" : art === "amp" ? "Change amp" : art === "cab" ? "Change cab or IR" : "Change model";
}

export function ChangeButton({ block, disabled }: { block: BlockState; disabled: boolean }) {
  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={disabled}
      onClick={() => {
        useRig.getState().select(block.index);
        useRig.getState().openPicker({ block: block.index });
      }}
    >
      <LayersIcon className="size-3.5" aria-hidden />
      {changeLabel(block)}
    </Button>
  );
}

/** Gear on the stage that a click enlarges. The magnifier shows on hover, except over a knob or a switch. */
export function Enlargeable({ block, name, className, children }: { block: number; name: string; className?: string; children: ReactNode }) {
  const enlarge = () => {
    useRig.getState().select(block);
    useRig.getState().setZoomed(true);
  };
  const onClick = (e: MouseEvent) => {
    if (!(e.target as HTMLElement).closest(CONTROLS)) enlarge();
  };
  return (
    <div className={cn("group/lens relative cursor-zoom-in transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none", className)} onClick={onClick}>
      {children}
      <button
        type="button"
        aria-label={`Enlarge ${name}`}
        onClick={enlarge}
        className="absolute -top-2 -right-2 z-[2] grid size-10 cursor-zoom-in place-items-center rounded-full bg-white/92 text-black opacity-0 shadow-[0_6px_18px_rgb(0_0_0/0.5)] transition-opacity duration-150 outline-none group-hover/lens:opacity-100 group-has-[[role=slider]:hover]/lens:opacity-0 group-has-[[role=switch]:hover]/lens:opacity-0 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <ZoomInIcon className="size-5" aria-hidden />
      </button>
    </div>
  );
}

const ZOOM_WIDTH: Record<GearArt, string> = {
  amp: "w-[min(94cqw,calc(100cqh*1.7),1200px)]",
  cab: "w-[min(60cqw,calc(100cqh*0.98),760px)]",
  capture: "w-[min(46cqw,calc(100cqh*0.6))]",
  pedal: "[--gw:min(46cqw,calc(100cqh*0.61))] w-(--gw)",
  eq: "[--gw:min(46cqw,calc(100cqh*0.61))] w-(--gw)",
};

/** Controls the gear's picture does not carry: they stand beside it. */
function besideControls(block: BlockState) {
  const art = artFor(block);
  return art === "cab" || art === "capture" ? knobsForBlock(block) : moreControls(block);
}

/** The selected block close up, over the dimmed stage, with every control it has. */
export function GearZoom({ preset, readOnly }: { preset: PresetState; readOnly: boolean }) {
  const selected = useRig((s) => s.selected);
  const snapTones = useDevice((s) => s.snapTones);
  const zoomOut = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const opener = document.activeElement;
    zoomOut.current?.focus({ preventScroll: true });
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  const block = selected === null ? undefined : preset.blocks[selected];
  if (!block) return null;

  const { device, order } = preset;
  const close = () => useRig.getState().setZoomed(false);
  const at = order.indexOf(block.index);
  const step = (to: number) => {
    useRig.getState().select(order[to]);
    useRig.getState().setGroup(groupOf(device, order, order[to]));
  };
  const art = artFor(block);
  const nameOf = (b: BlockState) => (artFor(b) === "capture" ? snapToneName(b, snapTones, device) : modelTitle(b));
  const name = nameOf(block);
  const amp = preset.blocks[ampCab(device).amp];
  const color = `var(--block-${block.code.toLowerCase()})`;
  const beside = besideControls(block);
  const look = cn(ZOOM_WIDTH[art], "drop-shadow-[0_30px_40px_rgb(0_0_0/0.65)]", !block.enabled && "saturate-[.3] brightness-[.6]");

  return (
    <section
      aria-label={`${name}, enlarged`}
      className="absolute inset-x-7 inset-y-3.5 z-20 flex flex-col overflow-hidden rounded-xl bg-[rgb(8_8_10/0.62)] shadow-[inset_0_0_0_1px_var(--glass-edge)] backdrop-blur-md animate-in fade-in duration-200 motion-reduce:animate-none [@media(max-height:820px)]:inset-y-2.5"
      onClick={(e) => {
        if (!(e.target as HTMLElement).closest(`${CONTROLS},[data-gear]`)) close();
      }}
    >
      <div className="flex items-center gap-3 px-4 pt-3.5" data-gear>
        <span className="size-2.5 flex-none rounded-full" style={{ background: color }} />
        <div className="flex min-w-0 flex-col">
          <h2 className="m-0 truncate text-lg leading-tight font-semibold">{name}</h2>
          {block.model?.origin && <span className="truncate text-xs text-silkscreen-3">Modeled on {block.model.origin}</span>}
        </div>
        <span className="grow" />
        <ChangeButton block={block} disabled={readOnly} />
        <Switch checked={block.enabled} disabled={readOnly} onCheckedChange={(on) => editEnabled(block.index, on)} aria-label={`${block.code} on`} />
        <Button ref={zoomOut} size="sm" onClick={close}>
          <ZoomOutIcon className="size-4" aria-hidden />
          Zoom out
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 items-center gap-3 px-3 py-4">
        <Button variant="secondary" size="icon" className="flex-none rounded-full" aria-label="Previous block" disabled={at <= 0} onClick={() => step(at - 1)}>
          <ChevronLeftIcon aria-hidden />
        </Button>
        <div className="flex h-full min-w-0 flex-1 items-center justify-center [container-type:size]">
          <div key={block.index} className="flex animate-in items-center gap-7 duration-300 zoom-in-90 motion-reduce:animate-none" data-gear>
            {art === "cab" ? (
              <Cab large name={name} ir={isUserIrFxid(block.fxid)} origin={block.model?.origin} match={{ name: nameOf(amp), origin: amp.model?.origin, type: amp.model?.type }} className={look} />
            ) : (
              <GearFor block={block} name={name} interactive scaled={art === "pedal" || art === "eq"} disabled={readOnly} onParam={(i, v) => editParam(block.index, i, v)} onToggleOn={(on) => editEnabled(block.index, on)} className={look} />
            )}
            {beside.length > 0 && (
              <div role="group" aria-label={`${name} controls`} className={cn("grid flex-none gap-x-5 gap-y-4 rounded-xl bg-[rgb(10_10_12/0.72)] px-5 py-4 shadow-[inset_0_0_0_1px_var(--glass-edge)]", beside.length > 1 && "grid-cols-2")}>
                {beside.map((k) =>
                  k.toggle ? (
                    <span key={k.id} className="flex w-[70px] flex-col items-center gap-1.5 text-xs font-medium text-silkscreen-2">
                      {paramTitle(k.label)}
                      <Switch size="sm" checked={k.value >= 0.5} disabled={readOnly} onCheckedChange={(on) => editParam(block.index, Number(k.id), on ? 1 : 0)} aria-label={`${name} ${paramTitle(k.label)}`} />
                    </span>
                  ) : (
                    <Dial key={k.id} label={paramTitle(k.label)} ariaLabel={`${name} ${paramTitle(k.label)}`} value={k.value} spec={k} size={beside.length > 6 ? 36 : 48} color={color} disabled={readOnly} onChange={(v) => editParam(block.index, Number(k.id), v)} className="w-[70px]" />
                  ),
                )}
              </div>
            )}
          </div>
        </div>
        <Button variant="secondary" size="icon" className="flex-none rounded-full" aria-label="Next block" disabled={at >= order.length - 1} onClick={() => step(at + 1)}>
          <ChevronRightIcon aria-hidden />
        </Button>
      </div>
      {art === "cab" && <p className="pb-3 text-center text-xs text-silkscreen-3">{`Choose a factory cab or one of your ${profileFor(device).userIr.slots} User IR slots with Change cab or IR.`}</p>}
    </section>
  );
}
