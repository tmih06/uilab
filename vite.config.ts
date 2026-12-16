import { fileURLToPath, URL } from "node:url";
import cloudflare from "@cloudflare/oxlint-config";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { redact } from "@tanstack/redact/vite";
import { configDefaults, defineConfig, lazyPlugins } from "vite-plus";
import type { PluginOption } from "vite-plus";
import {
  playgroundProps,
  sources,
  staticData,
  thumbnails,
} from "./scripts/vite-plugins.mts";

export default defineConfig({
  lint: {
    extends: [cloudflare],
    env: cloudflare.env,
    ignorePatterns: [
      ...cloudflare.ignorePatterns,
      "build/**",
      "coverage/**",
      "public/r/**",
      "registry.json",
      "dist/**",
      "dist-server/**",
      "out/**",
      ".next/**",
      ".cloudflare/**",
      ".swarm/**",
      ".agents/skills/extract-taste/**",
    ],
    jsPlugins: [
      { name: "vite-plus", specifier: "vite-plus/oxlint-plugin" },
      "./scripts/uilab-oxlint-plugin.mjs",
    ],
    options: { typeAware: true, typeCheck: true },
    overrides: [
      {
        files: ["scripts/**", "vite.config.ts"],
        rules: {
          "no-console": "off",
        },
      },
      {
        files: ["**/*.{ts,tsx,mts,cts}"],
        rules: {
          "no-implied-eval": "off",
          "typescript/no-implied-eval": "error",
        },
      },
    ],
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",
      "uilab/keyed-map-variable": "error",
      "uilab/no-direct-idle-callback": "error",
      "uilab/no-jsx-source-expression": "error",
      "uilab/no-manual-label-merge": "error",
      "uilab/no-sr-only-table": "error",
      "uilab/no-storage-initial-state": "error",
      "uilab/no-transition-all": "error",
      "uilab/phosphor-icon-weight": "error",
      "uilab/prefer-use-hydrated": "error",
      "uilab/svg-presentation-style": "error",
      // oxlint 1.94 bundled in vite-plus rejects the options
      // @cloudflare/oxlint-config passes to this rule; keep it at error.
      "@typescript-eslint/await-thenable": "error",
      "import/no-anonymous-default-export": "error",
      "jsx-a11y/alt-text": [
        "error",
        {
          elements: ["img"],
          img: ["Image"],
        },
      ],
      "jsx-a11y/aria-props": "error",
      "jsx-a11y/aria-proptypes": "error",
      "jsx-a11y/aria-unsupported-elements": "error",
      "jsx-a11y/role-has-required-aria-props": "error",
      "jsx-a11y/role-supports-aria-props": "error",
      "typescript/no-namespace": "error",
      "typescript/no-this-alias": "error",
      // Previews read the clock and number their own rows while rendering on
      // purpose (relative dates, running word and line counters).
      "react/immutability": "off",
      "react/purity": "off",

      "no-caller": "error",
      "no-extend-native": "error",
      "no-iterator": "error",
      "no-proto": "error",
      "no-template-curly-in-string": "error",
      "no-unassigned-vars": "error",
      "no-unmodified-loop-condition": "error",
      "oxc/bad-array-method-on-arguments": "error",
      "oxc/bad-match-all-arg": "error",
      "oxc/erasing-op": "error",
      "oxc/no-this-in-exported-function": "error",
      "oxc/only-used-in-recursion": "error",
      "promise/no-new-statics": "error",
      "react/iframe-missing-sandbox": "error",
      "react/no-unstable-nested-components": ["error", { allowAsProps: true }],
      "typescript/no-base-to-string": "error",
      "typescript/no-meaningless-void-operator": "error",
      "typescript/no-redundant-type-constituents": "error",
      "typescript/no-unnecessary-template-expression": "error",
      "typescript/no-unnecessary-type-arguments": "error",
      "typescript/no-unnecessary-type-conversion": "error",
      "typescript/no-unsafe-enum-comparison": "error",
      "typescript/no-useless-default-assignment": "error",
      "typescript/no-useless-empty-export": "error",
      "typescript/restrict-template-expressions": "error",
      "unicorn/no-accessor-recursion": "error",
      "unicorn/no-await-in-promise-methods": "error",
      "unicorn/no-confusing-array-with": "error",
      "unicorn/no-empty-file": "error",
      "unicorn/no-new-array": "error",
      "unicorn/no-single-promise-in-promise-methods": "error",
      "unicorn/no-unnecessary-await": "error",
      "unicorn/no-useless-fallback-in-spread": "error",
      "unicorn/no-useless-length-check": "error",

      "import/no-cycle": "warn",
      "import/no-empty-named-blocks": "error",
      "typescript/consistent-type-exports": "warn",
      "typescript/prefer-includes": "warn",
      "typescript/prefer-string-starts-ends-with": "warn",
      "typescript/require-await": "warn",
      "unicorn/no-thenable": "warn",
      "unicorn/prefer-array-find": "warn",
      "unicorn/require-post-message-target-origin": "warn",

      "jsx-a11y/anchor-has-content": "error",
      "jsx-a11y/anchor-is-valid": "error",
      "jsx-a11y/aria-activedescendant-has-tabindex": "error",
      "jsx-a11y/aria-role": "error",
      "jsx-a11y/autocomplete-valid": "error",
      "jsx-a11y/heading-has-content": "error",
      "jsx-a11y/html-has-lang": "error",
      "jsx-a11y/iframe-has-title": "error",
      "jsx-a11y/img-redundant-alt": "error",
      "jsx-a11y/label-has-associated-control": "error",
      "jsx-a11y/lang": "error",
      "jsx-a11y/media-has-caption": "error",
      "jsx-a11y/mouse-events-have-key-events": "error",
      "jsx-a11y/no-access-key": "error",
      "jsx-a11y/no-aria-hidden-on-focusable": "error",
      "jsx-a11y/no-distracting-elements": "error",
      "jsx-a11y/no-interactive-element-to-noninteractive-role": "error",
      "jsx-a11y/no-redundant-roles": "error",
      "jsx-a11y/scope": "error",
      "jsx-a11y/tabindex-no-positive": "error",
    },
  },
  fmt: {
    semi: true,
    singleQuote: false,
    trailingComma: "all",
    printWidth: 90,
    sortPackageJson: false,
    sortTailwindcss: {
      stylesheet: "./src/globals.css",
      functions: ["cn", "clsx"],
    },
    ignorePatterns: ["bun.lock", "registry.json", ".agents/skills/extract-taste/**"],
  },
  test: {
    exclude: [...configDefaults.exclude, ".swarm/**", "dist-server/**", "e2e/**"],
  },
  plugins: lazyPlugins((): Array<PluginOption> => [
    react(),
    // Native React owns static prerendering; Redact owns the smaller browser runtime.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- redact's vite plugin types return any
    redact({ environments: ["client"] }) as PluginOption,
    tailwindcss(),
    staticData(),
    thumbnails(),
    sources(),
    playgroundProps(),
  ]),
  resolve: {
    alias: {
      "@registry": fileURLToPath(new URL("./registry", import.meta.url)),
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
