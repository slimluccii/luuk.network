import { describe, expect, it } from "vite-plus/test";
import { lightIn } from "./glass-light";

const box = { left: 100, top: 200, right: 300, bottom: 260 };

describe("lightIn", () => {
  it("gives the pointer's place relative to the box's corner", () => {
    expect(lightIn(box, 150, 230)).toEqual({ x: 50, y: 30 });
  });

  it("still lights a box the pointer is beside, within reach", () => {
    expect(lightIn(box, 60, 180, 50)).toEqual({ x: -40, y: -20 });
  });

  it("gives nothing once the pointer is out of reach on any side", () => {
    expect(lightIn(box, 49, 230, 50)).toBeNull();
    expect(lightIn(box, 351, 230, 50)).toBeNull();
    expect(lightIn(box, 150, 149, 50)).toBeNull();
    expect(lightIn(box, 150, 311, 50)).toBeNull();
  });
});
