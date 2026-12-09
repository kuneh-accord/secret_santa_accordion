import { describe, expect, it } from "vitest";
import { unlock } from "../src/lib/gate.ts";

describe("organizer gate", () => {
  it("accepts the default password", async () => {
    expect(await unlock("Keyboard@23018")).toBe(true);
  });
  it("rejects a wrong password", async () => {
    expect(await unlock("keyboard@23018")).toBe(false);
    expect(await unlock("")).toBe(false);
  });
});
