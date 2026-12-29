import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DeviceKey } from "@shared/devices";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useDevice } from "@/state/device";
import { SlotPanel } from "./SlotPanel";

const initial = useDevice.getState();

function showSnapTone(device: DeviceKey, slot: number, name: string) {
  useDevice.setState({ device, status: "connected", snapTones: [{ slot, name, kind: "user" }], userIRs: null });
  render(
    <TooltipProvider>
      <SlotPanel onAddNam={vi.fn()} />
    </TooltipProvider>,
  );
}

afterEach(() => {
  cleanup();
  useDevice.setState(initial, true);
});

describe("SlotPanel", () => {
  it("numbers a GP-5 SnapTone tile from 1, like its label", () => {
    showSnapTone("gp5", 50, "MY AMP");
    expect(within(screen.getByRole("button", { name: "SnapTone 51, MY AMP" })).queryByText("51")).not.toBeNull();
  });

  it("keeps the GP-200's own SnapTone numbers, which start at 0", () => {
    showSnapTone("gp200", 3, "MY AMP");
    expect(within(screen.getByRole("button", { name: "SnapTone 3, MY AMP" })).queryByText("3")).not.toBeNull();
  });
});
