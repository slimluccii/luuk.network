import type { AstroUserConfig } from "astro";
import { fontProviders } from "astro/config";

const latin = ["U+0020-007F", "U+00A0-00FF"] as const;

export const fonts = [
  {
    provider: fontProviders.fontshare(),
    name: "Switzer",
    cssVariable: "--font-switzer",
    weights: ["100 900"],
    styles: ["normal", "italic"],
    fallbacks: ["system-ui", "sans-serif"],
    featureSettings: '"kern" 1',
    unicodeRange: [...latin],
  },
  {
    provider: fontProviders.fontshare(),
    name: "Boska",
    cssVariable: "--font-boska",
    weights: ["200 900"],
    styles: ["normal", "italic"],
    fallbacks: ["serif"],
    featureSettings: '"kern" 1',
    unicodeRange: [...latin],
  },
] satisfies NonNullable<AstroUserConfig["fonts"]>;
