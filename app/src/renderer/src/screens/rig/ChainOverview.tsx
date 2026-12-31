import { Fragment, useState, type ComponentProps, type CSSProperties, type DragEvent, type KeyboardEvent } from "react";
import { ArrowDownRightIcon, ArrowUpRightIcon, LockIcon } from "lucide-react";
import { Dial, GearFor, artFor, modelTitle } from "@/components/gear";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { profileFor } from "@shared/devices";
import { useDevice, usePedalName } from "@/state/device";
import { isGp5Family, snapToneReplacesAmpCab } from "@/state/device-model";
import type { BlockState, PresetState } from "@/state/device-types";
import { editOrder, editPatchFields, editVolume } from "./edits";
import { saveOnlyNote } from "./live-edits";
import { GROUPS, GROUP_TITLE, chainGroups, gapLabel, groupOf, isMovable, loopRange, moveBlock, moveLoopNode, moveToGroup, type GroupId, type LoopNode, type LoopPos } from "./order";
import { DRAG_MIME } from "./Pedalboard";
import { useRig } from "./rig-store";
import { snapToneName } from "./snaptone";

const IN_SPEC = { min: -20, max: 20, step: 1, unit: "dB" };
const OUT_SPEC = { min: 0, max: 100, step: 1 };

/** The signal chain from IN to OUT: every block in its group, the fixed order lock, and both levels. */
export function ChainOverview({ preset, readOnly }: { preset: PresetState; readOnly: boolean }) {
  const inputTrim = useDevice((s) => s.globals?.inputTrim);
  const connected = useDevice((s) => s.status === "connected");
  const pedal = usePedalName();

  return (
    <section aria-label="Signal chain overview" className="mx-7 flex items-center gap-3">
      {inputTrim !== undefined && (
        <Dial
          layout="row"
          size={30}
          label="In"
          ariaLabel="Input trim"
          value={inputTrim}
          spec={IN_SPEC}
          disabled={readOnly || !connected}
          onChange={(v) => useDevice.getState().setGlobal("inputTrim", v)}
          className="mt-5 shrink-0"
        />
      )}
      <Chain preset={preset} readOnly={readOnly} />
      <div className="mt-5 flex shrink-0 items-center gap-1">
        {isGp5Family(preset.device) && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span tabIndex={0} aria-label="Fixed order" className="grid size-6 place-items-center rounded-button text-silkscreen-4">
                <LockIcon className="size-[13px]" aria-hidden />
              </span>
            </TooltipTrigger>
            <TooltipContent>DST, NS, AMP, CAB and EQ keep a fixed order on the {pedal}</TooltipContent>
          </Tooltip>
        )}
        <Dial layout="row" size={30} label="Out" ariaLabel="Patch volume" value={preset.volume} spec={OUT_SPEC} disabled={readOnly} onChange={editVolume} />
      </div>
    </section>
  );
}

/** A dragged GP-200 FX loop node ("send" or "return"). */
const LOOP_MIME = "application/x-gp200-loop-node";

type DropAt = { target: number; side: "before" | "after" };

/**
 * Every block in signal order inside its group, with the FX loop's send and return nodes (GP-200 family) in their gaps. A click
 * on a block selects it, one on a group's name opens its board; blocks and nodes move by drag, a focused node by the arrow keys.
 */
function Chain({ preset, readOnly }: { preset: PresetState; readOnly: boolean }) {
  const { device, order, blocks } = preset;
  const group = useRig((s) => s.group);
  const selected = useRig((s) => s.selected);
  const snapTones = useDevice((s) => s.snapTones);
  const pedal = usePedalName();
  const [dragging, setDragging] = useState<{ block: number } | { node: LoopNode } | null>(null);
  const [drop, setDrop] = useState<DropAt | null>(null);
  const loop: LoopPos | null = preset.gp200 && { sendPos: preset.gp200.sendPos, returnPos: preset.gp200.returnPos };
  const groups = chainGroups(device, order, loop);
  const ns = profileFor(device).blocks.indexOf("NS");
  const nsOn = ns >= 0 && snapToneReplacesAmpCab(device) && blocks[ns].enabled;
  const codes = blocks.map((b) => b.code);
  const gapAt = ({ target, side }: DropAt) => order.indexOf(target) + (side === "after" ? 1 : 0);

  const moveNode = (node: LoopNode, pos: number) => {
    const next = loop && moveLoopNode(loop, node, pos, order.length);
    if (next) editPatchFields(node === "send" ? { sendPos: next.sendPos } : { returnPos: next.returnPos });
  };
  /** A node into a gap the pedal takes, or a block next to another (one dragged from the board shows its index on drop only). */
  const allowed = (e: DragEvent, at: DropAt) => {
    if (dragging && "node" in dragging) return !!loop && moveLoopNode(loop, dragging.node, gapAt(at), order.length) !== null;
    if (!e.dataTransfer.types.includes(DRAG_MIME)) return false;
    return !dragging || moveBlock(device, order, dragging.block, at.target, at.side) !== null;
  };
  const onDragOver = (target: number) => (e: DragEvent<HTMLElement>) => {
    if (readOnly) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const at: DropAt = { target, side: e.clientX < rect.left + rect.width / 2 ? "before" : "after" };
    if (!allowed(e, at)) {
      setDrop(null);
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "move";
    if (drop?.target !== at.target || drop.side !== at.side) setDrop(at);
  };
  /** Over a group's own area, beside its blocks: the block goes to the end of that group. */
  const onGroupDragOver = (e: DragEvent) => {
    if (readOnly || !e.dataTransfer.types.includes(DRAG_MIME)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };
  const onGroupDrop = (g: GroupId) => (e: DragEvent) => {
    const block = e.dataTransfer.getData(DRAG_MIME);
    const next = block === "" ? null : moveToGroup(device, order, Number(block), g);
    if (next) {
      e.preventDefault();
      editOrder(next);
      useRig.getState().setGroup(g);
    }
    endDrag();
  };
  const endDrag = () => {
    setDrop(null);
    setDragging(null);
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    if (!drop) return;
    e.stopPropagation();
    const node = e.dataTransfer.getData(LOOP_MIME);
    const block = e.dataTransfer.getData(DRAG_MIME);
    if (node === "send" || node === "return") moveNode(node, gapAt(drop));
    else if (block !== "") {
      const next = moveBlock(device, order, Number(block), drop.target, drop.side);
      if (next) editOrder(next);
    }
    endDrag();
  };

  return (
    <div role="group" aria-label="Signal chain" className="flex min-w-0 flex-1 items-end justify-center">
      {GROUPS.map((g) => {
        const items = groups[g];
        const active = g === group;
        const replaced = g === "amp" && nsOn;
        const isBoard = g !== "amp";
        return (
          <Fragment key={g}>
            {g !== "before" && <span aria-hidden className="mb-9 h-0.5 max-w-8 min-w-2 flex-1 bg-cable" />}
            <div className="flex min-w-24 flex-col gap-1" style={{ flex: `0 1 ${items.length * 108}px` }}>
              <button
                type="button"
                aria-pressed={active}
                aria-label={`${GROUP_TITLE[g]}${replaced ? ", replaced by SnapTone" : ""}`}
                onClick={() => useRig.getState().setGroup(g)}
                className={cn("max-w-full self-start truncate rounded-xs px-1 text-xs font-medium transition-colors hover:text-silkscreen", active ? "text-silkscreen" : "text-silkscreen-3")}
              >
                {replaced ? <span className="text-block-ns">Replaced by SnapTone</span> : GROUP_TITLE[g]}
              </button>
              <div
                onDragOver={isBoard ? onGroupDragOver : undefined}
                onDrop={isBoard ? onGroupDrop(g) : undefined}
                className={cn("flex min-h-[74px] items-center gap-0.5 rounded-lg p-1 transition-colors", active ? "bg-faceplate shadow-[inset_0_0_0_1px_var(--seam-strong)]" : "bg-well shadow-[inset_0_0_0_1px_var(--seam)]")}
              >
                {items.map((item) =>
                  "node" in item ? (
                    <LoopHandle
                      key={item.node}
                      node={item.node}
                      loop={loop!}
                      order={order}
                      codes={codes}
                      note={saveOnlyNote("save", "The new position", pedal)}
                      readOnly={readOnly}
                      onMove={(pos) => moveNode(item.node, pos)}
                      onDragStart={() => setDragging({ node: item.node })}
                      onDragEnd={endDrag}
                    />
                  ) : (
                    <ChainBlock
                      key={item.block}
                      block={blocks[item.block]}
                      name={artFor(blocks[item.block]) === "capture" ? snapToneName(blocks[item.block], snapTones, device) : modelTitle(blocks[item.block])}
                      isSelected={selected === item.block}
                      isReplaced={replaced}
                      dropSide={drop?.target === item.block ? drop.side : null}
                      draggable={!readOnly && isMovable(device, item.block)}
                      onClick={() => {
                        useRig.getState().select(item.block);
                        useRig.getState().setGroup(groupOf(device, order, item.block));
                      }}
                      onDragStart={(e) => {
                        e.dataTransfer.setData(DRAG_MIME, String(item.block));
                        e.dataTransfer.effectAllowed = "move";
                        setDragging({ block: item.block });
                      }}
                      onDragEnd={endDrag}
                      onDragOver={onDragOver(item.block)}
                      onDragLeave={() => drop?.target === item.block && setDrop(null)}
                      onDrop={onDrop}
                    />
                  ),
                )}
              </div>
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}

interface ChainBlockProps extends Omit<ComponentProps<"button">, "name"> {
  block: BlockState;
  name: string;
  isSelected: boolean;
  /** An engaged SnapTone plays in place of this block. */
  isReplaced: boolean;
  dropSide: DropAt["side"] | null;
}

function ChainBlock({ block, name, isSelected, isReplaced, dropSide, ...props }: ChainBlockProps) {
  const isPlaying = block.enabled && !isReplaced;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={`${block.code} ${name}, ${block.enabled ? "on" : "off"}`}
          aria-current={isSelected || undefined}
          style={{ "--c": `var(--block-${block.code.toLowerCase()})` } as CSSProperties}
          className={cn(
            "relative flex min-w-0 flex-1 flex-col items-center gap-1 rounded-md px-1 pt-1.5 pb-1 transition-colors",
            isSelected ? "bg-[color-mix(in_srgb,var(--c)_16%,transparent)] shadow-[inset_0_0_0_1.5px_var(--c)]" : "hover:bg-faceplate-raised",
          )}
          {...props}
        >
          {dropSide && <span aria-hidden className={cn("absolute inset-y-1 w-0.5 rounded-full bg-silkscreen", dropSide === "before" ? "-left-0.5" : "-right-0.5")} />}
          <span className={cn("grid h-11 w-full place-items-center [@media(max-height:820px)]:h-9", !isPlaying && (isReplaced ? "brightness-[.4] saturate-0" : "brightness-50 saturate-[.15]"))}>
            <GearFor block={block} name={name} className="h-full max-w-full [&>svg]:mx-auto [&>svg]:h-full [&>svg]:w-auto [&>svg]:max-w-full" />
          </span>
          <span className="flex w-full min-w-0 items-center justify-center gap-1 text-xs leading-4">
            <b className={cn("font-semibold", isPlaying ? "text-(--c)" : "text-silkscreen-4")}>{block.code}</b>
            <span className={cn("min-w-0 truncate", isPlaying ? "text-silkscreen-2" : "text-silkscreen-4")}>{name}</span>
          </span>
        </button>
      </TooltipTrigger>
      <TooltipContent>{`${block.code} ${name}`}</TooltipContent>
    </Tooltip>
  );
}

interface LoopHandleProps {
  node: LoopNode;
  loop: LoopPos;
  order: readonly number[];
  codes: readonly string[];
  /** When the move reaches the pedal */
  note: string;
  readOnly: boolean;
  onMove(pos: number): void;
  onDragStart(): void;
  onDragEnd(): void;
}

/** An FX loop node on the chain: a slider over the gaps it may take (drag it, or arrows, Home, End). */
function LoopHandle({ node, loop, order, codes, note, readOnly, onMove, onDragStart, onDragEnd }: LoopHandleProps) {
  const pos = node === "send" ? loop.sendPos : loop.returnPos;
  const [lo, hi] = loopRange(loop, node, order.length);
  const where = gapLabel(order, pos, codes);
  const Icon = node === "send" ? ArrowUpRightIcon : ArrowDownRightIcon;
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = ({ ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 } as Record<string, number>)[e.key];
    const to = e.key === "Home" ? lo : e.key === "End" ? hi : step === undefined ? null : pos + step;
    if (to === null) return;
    e.preventDefault();
    e.stopPropagation();
    if (!readOnly) onMove(to);
  };
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          role="slider"
          aria-label={`FX loop ${node}`}
          aria-valuemin={lo}
          aria-valuemax={Math.max(lo, hi)}
          aria-valuenow={pos}
          aria-valuetext={where}
          draggable={!readOnly}
          onKeyDown={onKeyDown}
          onDragStart={(e) => {
            e.dataTransfer.setData(LOOP_MIME, node);
            e.dataTransfer.effectAllowed = "move";
            onDragStart();
          }}
          onDragEnd={onDragEnd}
          className="relative flex h-6 shrink-0 cursor-grab items-center gap-1 rounded-sm bg-surface-solid px-1.5 text-xs font-medium whitespace-nowrap text-silkscreen-2 shadow-[inset_0_0_0_1px_var(--seam-strong)] hover:text-silkscreen"
        >
          <Icon className="size-3" aria-hidden />
          {node === "send" ? "Send" : "Return"}
        </button>
      </TooltipTrigger>
      <TooltipContent>{`FX loop ${node}, ${where}. Drag it or use the arrow keys. ${note}`}</TooltipContent>
    </Tooltip>
  );
}
