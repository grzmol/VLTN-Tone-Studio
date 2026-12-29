import { describe, expect, it } from "vitest";
import { profileFor } from "@shared/devices";
import { ampCab, chainGroups, chainItems, gapLabel, groupOf, groupsOf, joinAnd, loopRange, moveBlock, moveLoopNode, moveToGroup, nudge, orderHint } from "./order";
import type { Gp200Edit } from "@/state/device-types";
import { MERGE_MS, invert, pushEdit, type Edit } from "./history";

// 0 NR, 1 PRE, 2 DST, 3 AMP, 4 CAB, 5 EQ, 6 MOD, 7 DLY, 8 RVB, 9 NS
const DEFAULT = [0, 1, 2, 9, 3, 4, 5, 6, 7, 8];

describe("groupsOf", () => {
  it("splits around AMP and CAB", () => {
    expect(groupsOf("gp5", DEFAULT)).toEqual({ before: [0, 1, 2, 9], amp: [3, 4], after: [5, 6, 7, 8] });
  });
  it("puts movable blocks with the side they sit on", () => {
    const order = [7, 0, 2, 9, 3, 4, 5, 1, 6, 8];
    expect(groupsOf("gp5", order)).toEqual({ before: [7, 0, 2, 9], amp: [3, 4], after: [5, 1, 6, 8] });
    expect(groupOf("gp5", order, 7)).toBe("before");
    expect(groupOf("gp5", order, 1)).toBe("after");
    expect(groupOf("gp5", order, 4)).toBe("amp");
  });
});

describe("GP-200 family chains", () => {
  // 0 PRE, 1 WAH, 2 DST, 3 AMP, 4 NR, 5 CAB, 6 EQ, 7 MOD, 8 DLY, 9 RVB, 10 VOL
  const GP200 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const CODES = ["PRE", "WAH", "DST", "AMP", "NR", "CAB", "EQ", "MOD", "DLY", "RVB", "VOL"];
  it("groups around AMP and CAB without losing the block between them", () => {
    expect(groupsOf("gp200", GP200)).toEqual({ before: [0, 1, 2], amp: [3, 5], after: [4, 6, 7, 8, 9, 10] });
    expect(groupOf("gp200", GP200, 4)).toBe("after");
  });
  it("moves every block, the amp too", () => {
    expect(moveBlock("gp200", GP200, 3, 0, "before")).toEqual([3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10]);
    expect(moveToGroup("gp200", GP200, 9, "before")).toEqual([0, 1, 2, 9, 3, 4, 5, 6, 7, 8, 10]);
    expect(nudge("gp200", GP200, 5, -1)).toEqual([0, 1, 2, 3, 5, 4, 6, 7, 8, 9, 10]);
    expect(orderHint("gp200", GP200, "before", CODES)).toBe("Drag a pedal to reorder. PRE, WAH and DST can move.");
  });

  it("draws the FX loop nodes in their gaps, as stored", () => {
    expect(chainItems(GP200, { sendPos: 4, returnPos: 4 }).slice(2, 8)).toEqual([{ block: 2 }, { block: 3 }, { node: "send" }, { node: "return" }, { block: 4 }, { block: 5 }]);
    expect(chainItems(GP200, { sendPos: 4, returnPos: 6 }).map((i) => ("node" in i ? i.node : i.block))).toEqual([0, 1, 2, 3, "send", 4, 5, "return", 6, 7, 8, 9, 10]);
    // positions the pedal doesn't take still draw: 0 at the input, past the end at the output, a return ahead of the send
    expect(chainItems(GP200, { sendPos: 0, returnPos: 40 })).toMatchObject({ 0: { node: "send" }, 12: { node: "return" } });
    expect(chainItems(GP200, { sendPos: 6, returnPos: 2 }).filter((i) => "node" in i)).toEqual([{ node: "return" }, { node: "send" }]);
    expect([gapLabel(GP200, 4, CODES), gapLabel(GP200, 11, CODES), gapLabel(GP200, 0, CODES)]).toEqual(["after AMP", "after VOL", "before PRE"]);
  });

  it("moves a loop node only where the pedal takes it: 1..11, the return never ahead of the send", () => {
    const loop = { sendPos: 4, returnPos: 6 };
    expect(moveLoopNode(loop, "send", 1, 11)).toEqual({ sendPos: 1, returnPos: 6 });
    expect(moveLoopNode(loop, "send", 6, 11)).toEqual({ sendPos: 6, returnPos: 6 });
    expect(moveLoopNode(loop, "return", 11, 11)).toEqual({ sendPos: 4, returnPos: 11 });
    expect(moveLoopNode(loop, "send", 7, 11)).toBeNull();
    expect(moveLoopNode(loop, "return", 3, 11)).toBeNull();
    expect(moveLoopNode(loop, "send", 0, 11)).toBeNull();
    expect(moveLoopNode(loop, "return", 12, 11)).toBeNull();
    expect(moveLoopNode(loop, "send", 4, 11)).toBeNull();
    // a stored 0/0 pair: the return moves first, then the send can follow
    expect(moveLoopNode({ sendPos: 0, returnPos: 0 }, "send", 1, 11)).toBeNull();
    expect(moveLoopNode({ sendPos: 0, returnPos: 0 }, "return", 1, 11)).toEqual({ sendPos: 0, returnPos: 1 });
    expect(loopRange(loop, "send", 11)).toEqual([1, 6]);
    expect(loopRange(loop, "return", 11)).toEqual([4, 11]);
  });
});

describe("moveBlock", () => {
  it("moves a movable block next to another", () => {
    expect(moveBlock("gp5", DEFAULT, 0, 1, "after")).toEqual([1, 0, 2, 9, 3, 4, 5, 6, 7, 8]);
    expect(moveBlock("gp5", DEFAULT, 8, 6, "before")).toEqual([0, 1, 2, 9, 3, 4, 5, 8, 6, 7]);
    expect(moveBlock("gp5", DEFAULT, 7, 0, "before")).toEqual([7, 0, 1, 2, 9, 3, 4, 5, 6, 8]);
  });
  it("never splits the core", () => {
    expect(moveBlock("gp5", DEFAULT, 0, 2, "after")).toBeNull(); // between DST and NS
    expect(moveBlock("gp5", DEFAULT, 6, 3, "before")).toBeNull(); // between NS and AMP
    expect(moveBlock("gp5", DEFAULT, 6, 4, "after")).toBeNull(); // between CAB and EQ
  });
  it("allows the core edges", () => {
    expect(moveBlock("gp5", DEFAULT, 6, 2, "before")).toEqual([0, 1, 6, 2, 9, 3, 4, 5, 7, 8]);
    expect(moveBlock("gp5", DEFAULT, 0, 5, "after")).toEqual([1, 2, 9, 3, 4, 5, 0, 6, 7, 8]);
  });
  it("refuses fixed blocks, self drops and no-op moves", () => {
    expect(moveBlock("gp5", DEFAULT, 2, 0, "before")).toBeNull();
    expect(moveBlock("gp5", DEFAULT, 9, 0, "before")).toBeNull();
    expect(moveBlock("gp5", DEFAULT, 0, 0, "after")).toBeNull();
    expect(moveBlock("gp5", DEFAULT, 0, 1, "before")).toBeNull();
  });
  it("refuses to work on an invalid order", () => {
    expect(moveBlock("gp5", [0, 1, 2, 3, 9, 4, 5, 6, 7, 8], 0, 1, "after")).toBeNull();
  });
});

describe("moveToGroup", () => {
  it("drops just ahead of the core or at the chain end", () => {
    expect(moveToGroup("gp5", DEFAULT, 7, "before")).toEqual([0, 1, 7, 2, 9, 3, 4, 5, 6, 8]);
    expect(moveToGroup("gp5", DEFAULT, 0, "after")).toEqual([1, 2, 9, 3, 4, 5, 6, 7, 8, 0]);
  });
  it("never drops into the amp group or moves fixed blocks", () => {
    expect(moveToGroup("gp5", DEFAULT, 0, "amp")).toBeNull();
    expect(moveToGroup("gp5", DEFAULT, 5, "before")).toBeNull();
  });
  it("returns null when the block is already there", () => {
    expect(moveToGroup("gp5", DEFAULT, 8, "after")).toBeNull();
  });
});

describe("orderHint", () => {
  const CODES = ["NR", "PRE", "DST", "AMP", "CAB", "EQ", "MOD", "DLY", "RVB", "NS"];
  it("names the pedals that can move and the ones that stay, per side", () => {
    expect(orderHint("gp5", DEFAULT, "before", CODES)).toBe("Drag a pedal to reorder. NR and PRE can move; DST and NS stay in front of the amp.");
    expect(orderHint("gp5", DEFAULT, "after", CODES)).toBe("Drag a pedal to reorder. MOD, DLY and RVB can move; EQ stays right after the cab.");
  });
  it("follows the pedals when they change sides", () => {
    const allBefore = [0, 1, 6, 7, 8, 2, 9, 3, 4, 5];
    expect(orderHint("gp5", allBefore, "before", CODES)).toBe("Drag a pedal to reorder. NR, PRE, MOD, DLY and RVB can move; DST and NS stay in front of the amp.");
    expect(orderHint("gp5", allBefore, "after", CODES)).toBe("EQ stays right after the cab. To bring a pedal here, drag it onto “After the amp” in the chain overview.");
  });
  it("joins lists in plain English", () => {
    expect(joinAnd([])).toBe("");
    expect(joinAnd(["A"])).toBe("A");
    expect(joinAnd(["A", "B", "C"])).toBe("A, B and C");
  });
});

describe("nudge", () => {
  it("steps one position", () => {
    expect(nudge("gp5", DEFAULT, 0, 1)).toEqual([1, 0, 2, 9, 3, 4, 5, 6, 7, 8]);
    expect(nudge("gp5", DEFAULT, 7, -1)).toEqual([0, 1, 2, 9, 3, 4, 5, 7, 6, 8]);
  });
  it("jumps over the core as a unit", () => {
    expect(nudge("gp5", [0, 1, 2, 9, 3, 4, 5, 6, 7, 8], 1, 1)).toEqual([0, 2, 9, 3, 4, 5, 1, 6, 7, 8]);
    expect(nudge("gp5", DEFAULT, 6, -1)).toEqual([0, 1, 6, 2, 9, 3, 4, 5, 7, 8]);
  });
  it("stops at the ends and refuses fixed blocks", () => {
    expect(nudge("gp5", DEFAULT, 0, -1)).toBeNull();
    expect(nudge("gp5", DEFAULT, 8, 1)).toBeNull();
    expect(nudge("gp5", DEFAULT, 3, 1)).toBeNull();
  });
});

describe("chainGroups", () => {
  const asBlocks = (order: readonly number[]) => order.map((block) => ({ block }));

  it("cuts the GP-5 chain into its three groups", () => {
    expect(chainGroups("gp5", DEFAULT, null)).toEqual({ before: asBlocks([0, 1, 2, 9]), amp: asBlocks([3, 4]), after: asBlocks([5, 6, 7, 8]) });
  });
  it("draws a GP-200 block that stands between AMP and CAB in the amp group", () => {
    const { amp, cab } = ampCab("gp200");
    const [first, between, ...rest] = profileFor("gp200").blocks.map((_, b) => b).filter((b) => b !== amp && b !== cab);
    expect(chainGroups("gp200", [first, amp, between, cab, ...rest], null)).toEqual({ before: asBlocks([first]), amp: asBlocks([amp, between, cab]), after: asBlocks(rest) });
  });
  it("keeps every block and loop node when a group is empty", () => {
    const { amp, cab } = ampCab("gp200");
    const rest = profileFor("gp200").blocks.map((_, b) => b).filter((b) => b !== amp && b !== cab);
    const groups = chainGroups("gp200", [amp, cab, ...rest], { sendPos: 1, returnPos: rest.length + 2 });
    expect(groups.before).toEqual([]);
    expect(groups.amp).toEqual([{ block: amp }, { node: "send" }, { block: cab }]);
    expect(groups.after).toEqual([...asBlocks(rest), { node: "return" }]);
  });
});

describe("undo history", () => {
  const param = (to: number, at: number, index = 0, from = 0): Edit => ({ kind: "param", block: 2, index, from, to, at });

  it("merges a gesture on the same param into one step", () => {
    let past = pushEdit([], param(10, 0, 0, 5));
    past = pushEdit(past, param(20, 300));
    past = pushEdit(past, param(30, 600));
    expect(past).toEqual([{ kind: "param", block: 2, index: 0, from: 5, to: 30, at: 600 }]);
  });
  it("starts a new step after a pause or on another param", () => {
    let past = pushEdit([], param(10, 0));
    past = pushEdit(past, param(20, MERGE_MS + 1));
    past = pushEdit(past, param(30, MERGE_MS + 2, 1));
    expect(past).toHaveLength(3);
  });
  it("merges a drag on the same GP-200 patch field, not one on another field or entry", () => {
    const patch = (to: Gp200Edit, from: Gp200Edit, at: number): Edit => ({ kind: "patch", from, to, at });
    let past = pushEdit([], patch({ sendLevel: 10 }, { sendLevel: 0 }, 0));
    past = pushEdit(past, patch({ sendLevel: 20 }, { sendLevel: 10 }, 300));
    expect(past).toEqual([{ kind: "patch", from: { sendLevel: 0 }, to: { sendLevel: 20 }, at: 300 }]);
    past = pushEdit(past, patch({ exp: { 1: { max: 80 } } }, { exp: { 1: { max: 100 } } }, 400));
    past = pushEdit(past, patch({ exp: { 2: { max: 70 } } }, { exp: { 2: { max: 100 } } }, 500));
    expect(past).toHaveLength(3);
    expect(invert(past[0])).toMatchObject({ from: { sendLevel: 20 }, to: { sendLevel: 0 } });
  });
  it("inverts by swapping from and to", () => {
    expect(invert({ kind: "enabled", block: 1, from: true, to: false })).toEqual({ kind: "enabled", block: 1, from: false, to: true });
    expect(invert({ kind: "order", from: [1], to: [2] })).toEqual({ kind: "order", from: [2], to: [1] });
  });
});
