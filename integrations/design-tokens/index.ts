import type { AstroIntegration } from "astro";
import StyleDictionary from "style-dictionary";
import colorOklch from "./transformers/color-oklch";
import fluidSize from "./transformers/fluid-size";

export default function designTokens(): AstroIntegration {
  return {
    name: "design-tokens",
    hooks: {
      "astro:config:setup": async ({ logger }) => {
        // Explicit pipeline: the default `css` group's `size/rem` would choke on `{ min, max }`
        // objects and `color/css` would undo our oklch, so list only what we want.
        const transforms = ["attribute/cti", "name/kebab", "size/fluid-size", "color/oklch"];
        const build = async (source: string[], destination: string, selector: string) => {
          const sd = new StyleDictionary(
            {
              source,
              platforms: {
                css: {
                  transforms,
                  buildPath: ".generated",
                  files: [
                    {
                      destination,
                      format: "css/variables",
                      options: { selector },
                      filter: (token) => token.$type !== "fluid-scale",
                    },
                  ],
                },
              },
            },
            { verbosity: "silent" },
          );
          await sd.hasInitialized;
          sd.registerTransform(colorOklch);
          sd.registerTransform(fluidSize);
          await sd.buildAllPlatforms();
        };

        await build(["src/tokens.json", "src/tokens/**/*.json"], "tokens.css", ":root");
        // The light theme overrides a handful of colors; the script in <head> sets the attribute.
        await build(["src/tokens.light.json"], "tokens.light.css", ':root[data-theme="light"]');
        logger.info("Generated");
      },
    },
  };
}
