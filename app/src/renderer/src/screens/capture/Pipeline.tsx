import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Check, Send, TriangleAlert } from "lucide-react";
import { prepareNam } from "@shared/nam";
import { snapToneLabel } from "@shared/devices";
import { firstEmptySlot, isEmptySlot, linkedSlotOn, proposeSlotName, sanitizeSlotName } from "@shared/tone3000";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { Capture } from "@/components/gear";
import { SCENES } from "@/components/gear/scenes";
import { notifySuccess } from "@/app/notify";
import { cn } from "@/lib/utils";
import { convertToSnapTone } from "@/snaptone/convert";
import { useTestSignal } from "@/snaptone/signal";
import { useDevice, usePedalName, usePedalNameOrBoth } from "@/state/device";
import { DEFAULT_DEVICE, pedalName } from "@/state/device-model";
import { useNav } from "@/state/nav";
import { useAppSettings } from "@/screens/device/settings-store";
import { UseOnGp5 } from "@/screens/tones/SendSteps";
import { SnapToneSlotPicker, TestSignalNotice } from "@/screens/tones/SnapToneSteps";
import { CabIrPicker, noCabIrReason } from "@/screens/tones/CabIrPicker";
import { host } from "@/host";
import { openSheet, startSendDraft, useTones, type CabIrChoice } from "@/screens/tones/store";
import type { NamInfo } from "./nam/model";
import { isFlat } from "./nam/shaping";
import { exportText, useCapture } from "./store";
import { Led, PANEL, useCaptureTitle, useToneRecord } from "./parts";
import { verdictOf } from "./Head";

type StepStatus = "done" | "current" | "pending" | "fault";

function Step({ n, status, title, children }: { n: number; status: StepStatus; title: ReactNode; children?: ReactNode }) {
  return (
    <li className="relative flex gap-3 pb-2.5 last:pb-0 [&:not(:last-child)]:before:absolute [&:not(:last-child)]:before:top-6 [&:not(:last-child)]:before:bottom-0.5 [&:not(:last-child)]:before:left-2.5 [&:not(:last-child)]:before:w-px [&:not(:last-child)]:before:bg-seam-strong">
      <span
        aria-hidden
        className={cn(
          "grid size-[21px] flex-none place-items-center rounded-full text-[11px] font-bold",
          status === "done" && "bg-muted text-led-on",
          status === "current" && "text-silkscreen shadow-[inset_0_0_0_1.5px_var(--silkscreen)]",
          status === "pending" && "text-silkscreen-3 shadow-[inset_0_0_0_1px_var(--seam-strong)]",
          status === "fault" && "bg-led-fault/15 text-led-fault",
        )}
      >
        {status === "done" ? <Check className="size-3" strokeWidth={2.5} /> : status === "fault" ? <TriangleAlert className="size-3" /> : n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-px text-[12px]">
        <b className={cn("font-semibold", status === "pending" ? "text-silkscreen-2" : "text-silkscreen")}>
          <span className="sr-only">{`Step ${n}, ${status === "fault" ? "can't run" : status}: `}</span>
          {title}
        </b>
        {children}
      </div>
    </li>
  );
}

const Sub = ({ children }: { children: ReactNode }) => <span className="text-pretty text-silkscreen-3">{children}</span>;

function Stop({ name, title, sub, lit, caption, image }: { name: string; title: string; sub: string; lit: boolean; caption?: string; image?: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1 text-center">
      <Capture name={name} on={lit} caption={caption} image={image} className={cn("w-[84px] drop-shadow-[0_6px_6px_rgb(0_0_0/0.5)]", !lit && "brightness-70 saturate-40")} />
      <b className="text-[11px] font-semibold text-silkscreen">{title}</b>
      <span className="text-[11px] leading-tight text-balance text-silkscreen-3">{sub}</span>
    </div>
  );
}

function Hop({ top, bottom, note }: { top: string; bottom: string; note?: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5 pt-3 text-[11px] whitespace-nowrap text-silkscreen-3">
      <ArrowRight className="size-3.5" aria-hidden />
      {top}
      <b className="font-semibold text-silkscreen-2">{bottom}</b>
      {note && (
        <span className="max-w-28 truncate" title={note}>
          {note}
        </span>
      )}
    </div>
  );
}

export function Pipeline() {
  const loaded = useCapture((s) => s.loaded)!;
  const recipe = useCapture((s) => s.recipe)!;
  const base = useCapture((s) => s.base);
  const record = useToneRecord();
  const title = useCaptureTitle();
  const image = useTones((s) => (record?.image_url ? (s.images[record.image_url] ?? undefined) : undefined));
  const { info } = loaded;
  const device = useDevice((s) => s.device);
  const model = usePedalNameOrBoth();
  const verdict = verdictOf(info, linkedSlotOn(record, "snaptone", device), device);
  const blocked = info.unsupported !== null;
  const versionLabel = base === 0 ? "Original" : `Version ${base}`;
  const liteOnly = recipe.size === "lite" || (info.arch.kind === "A2" && !info.arch.submodels.some((s) => s.size === "full"));

  return (
    <section
      aria-label={`Make it ${model} ready`}
      className={cn(
        PANEL,
        "relative col-start-2 row-span-2 row-start-1 flex flex-col overflow-hidden shadow-[var(--glass-shine),0_0_0_1px_rgb(255_255_255/0.2)] min-[1421px]:col-start-3",
        "before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-block-ns",
      )}
    >
      <div className="px-5 pt-4 pb-2">
        <p className="m-0 mb-1 text-[12px] text-silkscreen-2">{model} version · user SnapTone</p>
        <h2 className="m-0 mb-1.5 text-[24px] leading-[1.1] font-bold tracking-[-0.01em]">Make it {model} ready</h2>
        <p className="m-0 text-[12px] text-pretty text-silkscreen-3">Tone Studio turns this capture into a SnapTone the way Valeton Suite does and writes it to the pedal.</p>
      </div>

      {blocked ? (
        <div className="mx-5 mt-2 flex gap-2.5 rounded-lg bg-well p-3 text-[12px]">
          <Led tone="fault" className="mt-1" />
          <div className="flex flex-col gap-0.5">
            <b className="font-semibold text-silkscreen">{verdict.label}</b>
            <span className="text-pretty text-silkscreen-2">{verdict.reason}</span>
          </div>
        </div>
      ) : (
        <Gp5Pipeline
          title={title}
          image={image}
          versionLabel={versionLabel}
          info={info}
          liteOnly={liteOnly}
          shaped={!isFlat(recipe.shaping)}
          exportFile={() => exportText(loaded, recipe)}
        />
      )}
    </section>
  );
}

interface Gp5PipelineProps {
  title: string;
  image?: string;
  versionLabel: string;
  info: NamInfo;
  /** The exported A2 keeps only its Lite size, so that is what becomes the SnapTone */
  liteOnly: boolean;
  shaped: boolean;
  exportFile: () => string;
}

function Gp5Pipeline({ title, image, versionLabel, info, liteOnly, shaped, exportFile }: Gp5PipelineProps) {
  const loaded = useCapture((s) => s.loaded)!;
  const record = useToneRecord();
  const go = useNav((s) => s.go);
  const background = useAppSettings((s) => s.settings.rigBackground);
  const toneId = loaded.source.kind === "tone" ? Number(loaded.source.ref) : null;
  const device = useDevice((s) => s.device);
  const pedal = usePedalName();
  const linked = linkedSlotOn(record, "snaptone", device);
  const linkedText = linked === null ? null : snapToneLabel(device ?? DEFAULT_DEVICE, linked);
  const isA2 = info.arch.kind === "A2";
  const a1Size = info.arch.kind === "A1" ? info.arch.size : "";
  const stopTitle = isA2 ? (liteOnly ? "A2-Lite" : "A2-Full") : `A1 ${a1Size}`;
  const [picked, setCabIr] = useState<CabIrChoice | null>(null);
  // The file's own gear type or TONE3000's can say the cab is in the capture; the GP-200 family keeps CAB as a block
  const gearType = useCapture((s) => s.recipe?.metadata.gear_type);
  const noCabIr = noCabIrReason(device, gearType, record?.gear);
  const cabIr = noCabIr === null ? picked : null;

  const sendViaTones = () => {
    if (toneId === null || loaded.key.modelId === null) return;
    startSendDraft(toneId, loaded.key.modelId, proposeSlotName(record?.title ?? title), "snaptone", { text: exportFile(), cabIr });
    openSheet(toneId);
    go("tones", String(toneId));
  };

  return (
    <>
      <div
        className="mx-5 grid grid-cols-[1fr_auto_1fr] items-center gap-1 rounded-xl bg-cover bg-bottom px-1.5 pt-4 pb-2.5 [&_b]:text-white [&_span]:text-white/85 [&_b]:[text-shadow:0_1px_4px_#000] [&_span]:[text-shadow:0_1px_4px_#000]"
        style={{ backgroundImage: `linear-gradient(transparent 45%, rgb(0 0 0 / 0.75)), url(${SCENES[background].url})` }}
        aria-label="Chain of approximations"
      >
        <Stop name={title} title={stopTitle} sub={versionLabel} lit caption={isA2 ? "NAM A2" : "NAM A1"} image={image} />
        <Hop top="Tone Studio" bottom="converts" note={cabIr ? `with ${cabIr.name}` : undefined} />
        <Stop name={linkedText ?? "SnapTone"} title="SnapTone" sub={linkedText !== null ? `On your ${pedal}` : "Can't be measured here"} lit={linkedText !== null} />
      </div>
      <ol className="m-0 min-h-0 flex-1 list-none overflow-auto px-5 pt-3 pb-3">
        <Step n={1} status="done" title={isA2 ? `A2: the ${liteOnly ? "Lite" : "Full"} size becomes the SnapTone` : `Already NAM A1 ${a1Size}`}>
          {isA2 && <Sub>Valeton Suite renders an A2's largest size into a SnapTone, and so does Tone Studio.</Sub>}
          <Sub>{shaped ? `Your shaping isn't in the file sent to the ${pedal}: baking it in needs the capture trainer, which this version doesn't include.` : "No conversion needed. Your level and info edits go with it."}</Sub>
        </Step>
        {toneId !== null ? (
          <Step n={2} status={linked !== null ? "done" : "current"} title={linkedText !== null ? `Linked to ${linkedText} on your ${pedal}` : `Send to the ${pedal}`}>
            <Sub>Tone Studio turns your version into a SnapTone, writes it to a user slot over USB and links the slot to this tone.</Sub>
            {noCabIr !== null ? (
              <Sub>{noCabIr}</Sub>
            ) : (
              <span className="mt-2 flex">
                <CabIrPicker value={cabIr} onChange={setCabIr} />
              </span>
            )}
            <Button variant={linked !== null ? "outline" : "default"} size="sm" className="mt-2 self-start" onClick={sendViaTones}>
              <Send className="size-3.5" aria-hidden />
              {linked !== null ? "Send again" : `Send to the ${pedal}…`}
            </Button>
          </Step>
        ) : (
          <LocalSend title={title} exportFile={exportFile} cabIr={cabIr} onCabIr={setCabIr} noCabIr={noCabIr} />
        )}
      </ol>
    </>
  );
}

type LocalPhase = "idle" | "converting" | "writing";

/**
 * A file opened from disk: convert it and write a user SnapTone slot directly (no TONE3000 tone to link). `noCabIr`:
 * why no cab IR is offered (noCabIrReason), null when one is.
 */
function LocalSend({
  title,
  exportFile,
  cabIr,
  onCabIr,
  noCabIr,
}: {
  title: string;
  exportFile: () => string;
  cabIr: CabIrChoice | null;
  onCabIr: (choice: CabIrChoice | null) => void;
  noCabIr: string | null;
}) {
  const connected = useDevice((s) => s.status === "connected");
  const snapTones = useDevice((s) => s.snapTones);
  const device = useDevice((s) => s.device);
  const deviceBusy = useDevice((s) => s.busy);
  const hasSignal = useTestSignal((s) => s.has);
  const pedal = usePedalName();
  const [name, setName] = useState(() => proposeSlotName(title));
  const [slot, setSlot] = useState<number | null>(null);
  const [phase, setPhase] = useState<LocalPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [written, setWritten] = useState<{ slot: number; name: string } | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (connected && !snapTones && !deviceBusy) void useDevice.getState().readSnapTones().catch(() => {});
  }, [connected, snapTones, deviceBusy]);
  useEffect(() => {
    if (slot === null && snapTones) setSlot(firstEmptySlot("snaptone", snapTones, device));
  }, [slot, snapTones, device]);

  const occupant = slot === null ? null : snapTones?.find((s) => s.slot === slot);
  const replacing = occupant && !isEmptySlot(occupant) ? occupant.name : null;
  const slotText = slot === null ? null : snapToneLabel(device ?? DEFAULT_DEVICE, slot);

  const send = async () => {
    if (slot === null) return;
    abort.current = new AbortController();
    setError(null);
    setWritten(null);
    setProgress(0);
    setPhase("converting");
    try {
      const wav = cabIr && (cabIr.kind === "file" ? cabIr.wav : await host.tones.readIr(cabIr.toneId));
      const file = await convertToSnapTone(prepareNam(exportFile()).json, setProgress, abort.current.signal, wav ?? undefined);
      setPhase("writing");
      setProgress(0);
      const stored = await useDevice.getState().uploadSnapTone(slot, name, file, { onProgress: setProgress });
      setWritten({ slot, name: stored });
      notifySuccess(`Wrote ${slotText} on your ${pedalName(useDevice.getState().device)}`, `The pedal calls it ${stored}.`);
    } catch (e) {
      if (!abort.current.signal.aborted) setError(e instanceof Error ? e.message : String(e));
    } finally {
      setPhase("idle");
    }
  };

  const working = phase !== "idle";
  return (
    <>
      <Step n={2} status={written ? "done" : error ? "fault" : "current"} title={written ? `Wrote ${snapToneLabel(device ?? DEFAULT_DEVICE, written.slot)} as ${written.name}` : `Write it to the ${pedal}`}>
        <Sub>Tone Studio turns it into a SnapTone (about 10 seconds) and writes a user slot over USB. Slot names hold 10 characters.</Sub>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <InputGroup className="w-36">
            <InputGroupInput
              aria-label={`Name on the ${pedal}`}
              value={name}
              maxLength={10}
              disabled={working}
              onChange={(e) => setName(sanitizeSlotName(e.target.value.toUpperCase()))}
              className="font-semibold tracking-[0.04em]"
            />
            <InputGroupAddon align="inline-end">
              <InputGroupText className="tabular-nums">{name.length}/10</InputGroupText>
            </InputGroupAddon>
          </InputGroup>
          <SnapToneSlotPicker value={slot} onChange={setSlot} disabled={working} />
          {noCabIr === null && <CabIrPicker value={cabIr} onChange={onCabIr} disabled={working} />}
        </div>
        {noCabIr !== null && <Sub>{noCabIr}</Sub>}
        {replacing && !working && written?.slot !== slot && <Sub>Replaces {replacing}. A SnapTone can't be read back from the pedal.</Sub>}
        {working && <Progress value={progress * 100} className="mt-2 w-56" aria-label={phase === "converting" ? "SnapTone conversion progress" : "SnapTone write progress"} />}
        {working && <Sub>{phase === "converting" ? "Making the SnapTone…" : `Writing ${slotText}…`}</Sub>}
        <Button
          variant="default"
          size="sm"
          className="mt-2 self-start"
          disabled={!connected || slot === null || !name || working || Boolean(deviceBusy) || hasSignal === false}
          onClick={() => void send()}
        >
          {working ? <Spinner className="size-3.5" /> : <Send className="size-3.5" aria-hidden />}
          {replacing ? `Replace ${replacing} in ${slotText}` : slotText !== null ? `Write to ${slotText}` : `Write to the ${pedal}`}
        </Button>
        {!connected && <Sub>Connect the {pedal} to write it.</Sub>}
        <TestSignalNotice />
        {error && (
          <span className="text-led-fault" role="alert">
            {error}
          </span>
        )}
      </Step>
      <Step n={3} status={written ? "done" : "pending"} title="Use it in a preset">
        <Sub>Files opened from disk aren't TONE3000 tones, so there's nothing to link back. Pick the slot in a preset's NS block.</Sub>
        {written && <UseOnGp5 isIr={false} slot={written.slot} />}
      </Step>
    </>
  );
}
