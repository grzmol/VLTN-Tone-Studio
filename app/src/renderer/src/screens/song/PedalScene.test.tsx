import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { useDevice } from "@/state/device";
import { PedalScene } from "./PedalScene";

afterEach(async () => {
  cleanup();
  await useDevice.getState().disconnect();
});

it("names the preset the pedal plays, and shows nothing without a pedal", async () => {
  const { container } = render(<PedalScene />);
  expect(container.childElementCount).toBe(0);
  await act(() => useDevice.getState().connect("mock", { mockDevice: "gp200" }));
  expect(screen.getByRole("heading").textContent).toBe(useDevice.getState().preset?.name);
});
