import { useEffect, useState } from "react";
import appIcon from "@/assets/app-icon.webp";
import { listNames, profileFor } from "@shared/devices";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { host } from "@/host";
import { SUPPORTED_DEVICE_KEYS } from "@/state/driver/types";
import { useUi } from "@/state/ui";
import { checkForUpdates } from "../updates";

const PLATFORM: Record<string, string> = { darwin: "macOS", win32: "Windows", linux: "Linux" };
/** "GP-5 and GP-50": the models this build connects to. */
const MODELS = listNames(SUPPORTED_DEVICE_KEYS, "and");
/** "100 " when every supported model has the same slot count, else nothing. */
const slotCounts = new Set(SUPPORTED_DEVICE_KEYS.map((k) => profileFor(k).slotCount));
const SLOTS = slotCounts.size === 1 ? `${[...slotCounts][0]} ` : "";

/** Help › About VLTN Tone Studio. One of the rare places for the brand violet. */
export function AboutDialog() {
  const open = useUi((s) => s.aboutOpen);
  const setOpen = useUi((s) => s.setAboutOpen);
  const [version, setVersion] = useState<string | null>(null);
  useEffect(() => {
    if (open && version === null) void host.app.version().then(setVersion, () => setVersion(""));
  }, [open, version]);

  const where = host.kind === "electron" ? `Desktop app for ${PLATFORM[host.platform] ?? host.platform}` : "Web version";
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent showCloseButton={false} className="w-[420px] max-w-[calc(100vw-48px)] gap-5 sm:max-w-[420px]">
        <div className="flex items-center gap-3">
          <img src={appIcon} alt="" className="size-11" />
          <div className="flex flex-col gap-0.5">
            <DialogTitle className="text-lg font-semibold tracking-[-0.012em]">VLTN Tone Studio</DialogTitle>
            <span className="text-xs text-silkscreen-3 tabular-nums">
              {version ? (version === "web" ? where : `Version ${version} · ${where}`) : where}
            </span>
          </div>
        </div>
        <DialogDescription className="text-[13px] text-pretty text-silkscreen-2">
          {`Editor and librarian for the Valeton ${MODELS}: shape presets live on the pedal, sort its ${SLOTS}preset slots, back them up, and bring NAM captures and IRs from TONE3000.`}
        </DialogDescription>
        <p className="text-xs text-pretty text-silkscreen-3">Valeton, {MODELS} are trademarks of their owners. This app is not made or endorsed by Valeton.</p>
        <DialogFooter>
          {host.kind === "electron" && (
            <Button variant="outline" onClick={() => void checkForUpdates()}>
              Check for updates
            </Button>
          )}
          <DialogClose asChild>
            <Button>Close</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
