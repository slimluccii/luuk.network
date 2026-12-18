import { configDefaults, defineConfig } from "vite-plus";

// Vite+ reads this file for lint, fmt, test, staged and run. Astro builds with its own
// astro.config.ts and does not load this file.
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    // Claude Code worktrees hold full copies of the repo, tests included.
    exclude: [...configDefaults.exclude, ".claude/**"],
  },
  fmt: {},
  lint: {
    plugins: ["typescript", "unicorn", "oxc", "import"],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    categories: {
      correctness: "warn",
    },
    rules: {
      "import/no-cycle": "error",
      "import/no-self-import": "error",
      "import/no-duplicates": "error",
      "vite-plus/prefer-vite-plus-imports": "error",
    },
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
  staged: {
    "*": "vp check --fix",
  },
  run: {
    tasks: {
      // Not cached: it regenerates the astro: module types and runs the DatoCMS codegen over the
      // network, so its result can change without any local file changing.
      "astro-check": {
        command: "astro check",
        cache: false,
      },
      verify: {
        command: ["vp check", "vp test run"],
        dependsOn: ["astro-check"],
        cache: {
          // astro-check rewrites the icon sprite on every run, and no check reads it.
          input: [{ auto: true }, "!.generated/*.svg"],
        },
      },
    },
  },
});
