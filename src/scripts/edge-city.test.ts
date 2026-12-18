import { describe, expect, it } from "vite-plus/test";
import { edgeCity } from "./edge-city";

describe("edgeCity", () => {
  it("names the city of a region, with or without a server number", () => {
    expect(edgeCity("DE1")).toBe("Frankfurt");
    expect(edgeCity("AMS")).toBe("Amsterdam");
    expect(edgeCity("AMS12")).toBe("Amsterdam");
  });

  it("prefers a region whose own code ends in a digit", () => {
    expect(edgeCity("IQ2")).toBe("Baghdad");
  });

  it("returns a code it does not know", () => {
    expect(edgeCity("XX9")).toBe("XX9");
  });

  it("uses the Dutch name where Dutch has its own", () => {
    expect(edgeCity("UK", "nl")).toBe("Londen");
    expect(edgeCity("AT1", "nl-NL")).toBe("Wenen");
    expect(edgeCity("DE1", "nl")).toBe("Frankfurt");
    expect(edgeCity("UK", "en")).toBe("London");
  });
});
