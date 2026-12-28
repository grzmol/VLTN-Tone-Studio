import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { notifyError } from "@/app/notify";
import { DeviceUnit } from "@/components/gear";
import { SCENES } from "@/components/gear/scenes";
import { host } from "@/host";
import { profileFor } from "@shared/devices";
import { useDevice } from "@/state/device";
import { attachedDevice, DEFAULT_DEVICE } from "@/state/device-model";
import { useNav } from "@/state/nav";
import { useCommand, useStatusHints, useStatusMessage } from "@/state/ui";
import { BackupsPanel } from "./BackupsPanel";
import { ConnectionHeader } from "./ConnectionHeader";
import { DiagnosticsPanel, copyReport, useChecks } from "./DiagnosticsPanel";
import { Gp200CatalogPanel } from "./Gp200CatalogPanel";
import { GlobalEqPanel } from "./GlobalEqPanel";
import { connectionView } from "./guidance";
import { PedalSettings, RawRecords } from "./PedalSettings";
import { SettingsView } from "./SettingsView";
import { useAppSettings } from "./settings-store";
import { Gp180Inspection } from './Gp180Inspection';

const HINTS = [
  { keys: ["Mod", "Shift", "B"], label: "back up now" },
  { keys: ["Mod", ","], label: "settings" },
];

/** Device (connection, pedal settings, backups, diagnostics) and, with `param=settings`, app Settings. */
export function DeviceScreen() {
  const param = useNav((s) => s.param);
  useStatusHints(HINTS);
  return param === "settings" ? <SettingsView /> : <DevicePage />;
}

function DevicePage() {
  const input = useDevice(
    useShallow((s) => ({
      status: s.status,
      error: s.error,
      mode: s.mode,
      hostStatus: s.hostStatus,
      disconnectReason: s.disconnectReason,
      lastConnectedAt: s.lastConnectedAt,
      device: s.device,
      portName: s.portName,
    })),
  );
  const view = connectionView({ ...input, platform: host.platform });
  // GP-200 family effect names come from the effect list: its panel (built in, or import your own) shows for those pedals
  const gp200 = useDevice((s) => [attachedDevice(s), s.device].some((k) => k !== null && profileFor(k).family === "gp200"));
  const shownDevice = useDevice((s) => attachedDevice(s) ?? s.device) ?? DEFAULT_DEVICE;
  const background = useAppSettings((s) => s.settings.rigBackground);
  const checks = useChecks();
  const [guideOpen, setGuideOpen] = useState(view.openGuide);
  const guideRef = useRef<HTMLDivElement>(null);

  useStatusMessage({ led: view.led, text: view.statusText });

  // The driver-problem state opens the Windows 11 guide by itself.
  useEffect(() => {
    if (view.openGuide) setGuideOpen(true);
  }, [view.openGuide]);

  // Host checks feed the Diagnostics card; run them once when the page opens if nothing ran yet.
  useEffect(() => {
    if (!useDevice.getState().hostStatus) void useDevice.getState().checkHost();
    void useAppSettings.getState().load().catch(() => {});
  }, []);

  useCommand("diagnostics-report", () => copyReport(checks));
  useCommand("open-backups-folder", () => host.files.openBackupsFolder().catch((e) => notifyError("Couldn't open the backups folder", e)));

  const showFix = () => {
    setGuideOpen(true);
    requestAnimationFrame(() => guideRef.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }));
  };

  return (
    <div className="h-full overflow-auto">
      <div className="relative mx-7 mt-4 flex min-h-[300px] items-end gap-2 overflow-hidden rounded-xl bg-[#141210] bg-cover bg-bottom pb-6 shadow-[inset_0_0_0_1px_var(--glass-edge)]" style={{ backgroundImage: `linear-gradient(90deg, transparent 12%, rgb(8 8 10 / 0.72) 42%), url(${SCENES[background].url})` }}>
        <span className="hidden w-[320px] shrink-0 justify-center pl-6 min-[1100px]:flex">
          <DeviceUnit device={shownDevice} className="max-h-[264px] max-w-full object-contain drop-shadow-[0_14px_14px_rgb(0_0_0/0.6)]" />
        </span>
        <div className="min-w-0 flex-1 self-center">
          <ConnectionHeader view={view} onShowFix={showFix} />
        </div>
      </div>
      <div className="flex flex-col gap-4 px-7 pt-4 pb-7">
        <PedalSettings offline={view.offline} />
        <Gp180Inspection />
        <GlobalEqPanel offline={view.offline} />
        <RawRecords />
        <div className="grid grid-cols-2 items-start gap-4">
          <div className="flex min-w-0 flex-col gap-4">
            {gp200 && <Gp200CatalogPanel />}
            <BackupsPanel offline={view.offline} />
          </div>
          <DiagnosticsPanel guideOpen={guideOpen} onGuideOpenChange={setGuideOpen} guideRef={guideRef} />
        </div>
      </div>
    </div>
  );
}
