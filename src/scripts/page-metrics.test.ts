import { describe, expect, it } from "vite-plus/test";
import {
  edgeFromServerHeader,
  edgeLocation,
  formatBytes,
  measurePage,
  withSizes,
} from "./page-metrics";

const navigation = { encodedBodySize: 20_000, fetchStart: 2, requestStart: 10, responseStart: 158 };

describe("measurePage", () => {
  it("sums stylesheets and scripts separately, by what came over the wire", () => {
    const metrics = measurePage(navigation, [
      {
        name: "https://example.test/_astro/base.css",
        initiatorType: "link",
        encodedBodySize: 6000,
      },
      {
        name: "https://example.test/_astro/page.css?v=2",
        initiatorType: "link",
        encodedBodySize: 1500,
      },
      {
        name: "https://example.test/_astro/dust.js",
        initiatorType: "script",
        encodedBodySize: 8000,
      },
      {
        name: "https://example.test/_astro/chunk.js",
        initiatorType: "other",
        encodedBodySize: 3000,
      },
      { name: "https://example.test/font.woff2", initiatorType: "css", encodedBodySize: 40_000 },
      { name: "https://example.test/cover.png", initiatorType: "img", encodedBodySize: 90_000 },
    ]);

    expect(metrics).toEqual({ html: 20_000, css: 7500, js: 11_000, response: 148 });
  });

  it("counts the wait from the fetch when the page was never requested", () => {
    const cached = { ...navigation, requestStart: 0, responseStart: 6 };

    expect(measurePage(cached, []).response).toBe(4);
  });

  it("reads the edge location from the page's Server-Timing header", () => {
    const withEdge = { ...navigation, serverTiming: [{ name: "edge", description: "Amsterdam" }] };

    expect(edgeLocation(withEdge)).toBe("Amsterdam");
    expect(measurePage(withEdge, []).edge).toBe("Amsterdam");
    expect(edgeLocation(navigation)).toBeUndefined();
  });
});

describe("formatBytes", () => {
  it("shows kilobytes below a million bytes and megabytes from there", () => {
    expect(formatBytes(13_600, "en")).toBe("13.6 kB");
    expect(formatBytes(999_949, "en")).toBe("999.9 kB");
    expect(formatBytes(1_000_000, "en")).toBe("1 MB");
    expect(formatBytes(2_540_000, "nl")).toBe("2,5 MB");
  });
});

describe("edgeFromServerHeader", () => {
  it("takes the PoP code out of Bunny's Server header", () => {
    expect(edgeFromServerHeader("BunnyCDN-AMS1-1066")).toBe("AMS1");
    expect(edgeFromServerHeader("BunnyCDN-de1-879")).toBe("DE1");
  });

  it("says nothing for another server, or none", () => {
    expect(edgeFromServerHeader("nginx")).toBeUndefined();
    expect(edgeFromServerHeader(null)).toBeUndefined();
  });
});

describe("withSizes", () => {
  it("asks for the length of stylesheets and scripts that report none, and of nothing else", async () => {
    const asked: string[] = [];
    const resources = await withSizes(
      [
        { name: "https://example.test/a.css", initiatorType: "link", encodedBodySize: 0 },
        { name: "https://example.test/b.js", initiatorType: "script", encodedBodySize: 0 },
        { name: "https://example.test/c.js", initiatorType: "script", encodedBodySize: 900 },
        { name: "https://example.test/font.woff2", initiatorType: "css", encodedBodySize: 0 },
      ],
      async (url) => {
        asked.push(url);
        return 5000;
      },
    );

    expect(asked).toEqual(["https://example.test/a.css", "https://example.test/b.js"]);
    expect(measurePage(navigation, resources)).toMatchObject({ css: 5000, js: 5900 });
  });
});
