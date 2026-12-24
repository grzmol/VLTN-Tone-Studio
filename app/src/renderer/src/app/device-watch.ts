import { useEffect } from "react";
import { host } from "@/host";
import { useDevice } from "@/state/device";
import { pedalName } from "@/state/device-model";
import { useNav } from "@/state/nav";
import { reconnect } from "./commands";
import { notifySuccess, showToast } from "./notify";

/**
 * Shell reactions to the device store: a toast when the pedal goes away or comes back (overlays.md C/G), and
 * taskbar/dock progress for long jobs (electron.md › Hardware access).
 */
export function useDeviceWatch(): void {
  useEffect(() => {
    let lostAt: number | null = null;
    let lastProgress: number | null = null;
    return useDevice.subscribe((s, prev) => {
      if (prev.status === "connected" && s.status === "disconnected" && s.disconnectReason === "lost") {
        lostAt = Date.now();
        const edits = s.unsavedChanges;
        showToast({
          tone: "fault",
          title: `The ${pedalName(s.device)} disconnected`,
          body: `Check the USB cable and power. Tone Studio tries to reconnect on its own.${edits ? ` Your ${edits} unsaved change${edits === 1 ? " is" : "s are"} still here.` : ""}`,
          action: { label: "Reconnect", run: reconnect, retry: true },
        });
      }
      if (s.status === "connected" && prev.status !== "connected" && lostAt !== null) {
        lostAt = null;
        notifySuccess(`The ${pedalName(s.device)} is back`, "Reconnected over USB.", { label: "Open Rig", run: () => useNav.getState().go("rig") });
      }
      if (s.archiveFailure && s.archiveFailure !== prev.archiveFailure) {
        showToast({
          tone: "fault",
          title: `${s.archiveFailure.name} is on the pedal, but Tone Studio couldn't update its copy`,
          body: `Keep the original file. The pedal can't send it back. ${s.archiveFailure.message}`,
        });
      }
      const progress = s.busy && s.busy.kind !== "sync" ? s.busy.progress : null;
      if (progress !== lastProgress && (progress === null || lastProgress === null || Math.abs(progress - lastProgress) >= 0.01)) {
        lastProgress = progress;
        void host.app.setProgress(progress).catch(() => {});
      }
    });
  }, []);
}
