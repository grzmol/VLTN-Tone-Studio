import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useDevice } from "@/state/device";
import type { BlockCode } from "@/state/device-types";
import { changeLabel } from "./GearZoom";
import { RigScreen } from "./RigScreen";
import { useRig } from "./rig-store";

const connect = async () => {
  await useDevice.getState().connect("mock", { mockDevice: "gp200" });
  useRig.setState({ group: "before", selected: null, picker: null, isZoomed: false });
};

beforeEach(async () => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  await connect();
});
afterEach(async () => {
  cleanup();
  await useDevice.getState().disconnect();
});

const enlarged = () => screen.queryByRole("region", { name: /enlarged$/ });
const dst = () => useDevice.getState().preset!.blocks.find((b) => b.code === "DST")!;

it("enlarges the pedal that is clicked and Escape goes back", () => {
  render(<RigScreen />, { wrapper: TooltipProvider });
  fireEvent.click(screen.getAllByRole("img", { name: new RegExp(`^${dst().model!.title} DST pedal`) }).at(-1)!);
  expect(enlarged()?.getAttribute("aria-label")).toBe(`${dst().model!.title}, enlarged`);
  fireEvent.keyDown(window, { key: "Escape" });
  expect(enlarged()).toBeNull();
});

it("does not enlarge a pedal when its knob is clicked", () => {
  render(<RigScreen />, { wrapper: TooltipProvider });
  const [knob] = screen.getAllByRole("slider", { name: new RegExp(`^${dst().model!.title} `) });
  fireEvent.click(knob);
  expect(enlarged()).toBeNull();
});

it("steps to the next block in the chain and zooms out with the button", () => {
  const { order, blocks } = useDevice.getState().preset!;
  useRig.setState({ selected: order[0], isZoomed: true });
  render(<RigScreen />, { wrapper: TooltipProvider });
  fireEvent.click(screen.getByRole("button", { name: "Next block" }));
  expect(useRig.getState().selected).toBe(blocks[order[1]].index);
  fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
  expect(enlarged()).toBeNull();
});

it("names the change button after what the block holds", () => {
  const label = (code: BlockCode) => changeLabel({ code, fxid: 1 });
  expect([label("NS"), label("AMP"), label("CAB"), label("DST")]).toEqual(["Change SnapTone", "Change amp", "Change cab or IR", "Change model"]);
});
