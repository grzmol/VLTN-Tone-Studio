import { describe, expect, it } from "vitest";
import type { SummaryBlock } from "./preset-summary";
import { coverGear } from "./cover-gear";

const block = (code: string, enabled: boolean, fxid = 1) => ({ index: 0, code, fxid, enabled, params: [], model: { title: code, params: [] } }) as unknown as SummaryBlock;

describe("coverGear", () => {
  it("shows the amp, the cab and one pedal from each side that is on", () => {
    const cover = coverGear({ device: "gp5", blocks: [block("PRE", true), block("DST", true), block("AMP", true), block("CAB", true), block("DLY", false), block("RVB", true), block("NS", false)] });
    expect([cover.amp?.code, cover.cab?.code, cover.capture]).toEqual(["AMP", "CAB", undefined]);
    expect(cover.pedals.map((b) => b?.code)).toEqual(["DST", "RVB"]);
  });

  it("shows the SnapTone alone when it plays in place of the amp and cab", () => {
    const cover = coverGear({ device: "gp5", blocks: [block("AMP", true), block("CAB", true), block("NS", true)] });
    expect([cover.capture?.code, cover.amp, cover.cab]).toEqual(["NS", undefined, undefined]);
  });

  it("leaves out gear whose model is unknown", () => {
    const unknown = { ...block("AMP", true), model: undefined } as unknown as SummaryBlock;
    expect(coverGear({ device: "gp200", blocks: [unknown] })).toMatchObject({ amp: undefined, cab: undefined, pedals: [undefined, undefined] });
  });
});
