import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GearPictures, type RenderGear } from "./pictures";
import type { GearSpec, RenderedGear } from "./spec";

const spec = (name: string): GearSpec => ({ kind: "cab", name, speakers: 4, ir: false, look: {} as never });
const gear = (w = 10): RenderedGear => ({ full: new Blob(), thumb: new Blob(), w, h: 10, spots: {} });

function setup(render: RenderGear, savedKeys: Record<string, RenderedGear> = {}) {
  const saved = { read: vi.fn(async (key: string) => savedKeys[key]), save: vi.fn(async () => {}) };
  const start = vi.fn(() => render);
  return { pictures: new GearPictures(start, saved), saved, start };
}

const originalUrl = { create: URL.createObjectURL };
beforeEach(() => {
  URL.createObjectURL = () => "blob:picture";
});
afterEach(() => {
  URL.createObjectURL = originalUrl.create;
  vi.restoreAllMocks();
});

it("renders one picture at a time, the large ones first", async () => {
  const order: string[] = [];
  let running = 0;
  const { pictures } = setup(async (s) => {
    expect(++running).toBe(1);
    await Promise.resolve();
    running--;
    order.push("name" in s ? s.name : "");
    return gear();
  });
  pictures.request("a", spec("thumb 1"), false);
  pictures.request("b", spec("thumb 2"), false);
  pictures.request("c", spec("stage"), true);
  await vi.waitFor(() => expect(order).toEqual(["stage", "thumb 1", "thumb 2"]));
});

it("shows a saved picture without starting the renderer", async () => {
  const { pictures, start } = setup(async () => gear(), { a: gear(77) });
  pictures.request("a", spec("saved"), true);
  await vi.waitFor(() => expect(pictures.get("a")?.w).toBe(77));
  expect(start).not.toHaveBeenCalled();
});

it("saves what it rendered under the same key", async () => {
  const { pictures, saved } = setup(async () => gear());
  pictures.request("a", spec("new"), true);
  await vi.waitFor(() => expect(saved.save).toHaveBeenCalledWith("a", expect.objectContaining({ w: 10 })));
});

it("skips a picture nobody waits for any more", async () => {
  const render = vi.fn<RenderGear>(async () => gear());
  const { pictures } = setup(render);
  pictures.request("a", spec("gone"), false)();
  pictures.request("b", spec("wanted"), false);
  await vi.waitFor(() => expect(pictures.get("b")).not.toBeNull());
  expect(render).toHaveBeenCalledTimes(1);
});

it("keeps the drawings and stops rendering after a failure", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const render = vi.fn<RenderGear>(async () => Promise.reject(new Error("no WebGL")));
  const { pictures } = setup(render);
  pictures.request("a", spec("one"), true);
  await vi.waitFor(() => expect(warn).toHaveBeenCalledOnce());
  pictures.request("b", spec("two"), true);
  await Promise.resolve();
  expect(render).toHaveBeenCalledTimes(1);
  expect(pictures.get("a")).toBeNull();
});
