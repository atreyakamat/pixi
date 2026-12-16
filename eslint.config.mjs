import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // An async call whose failure nobody handles is a silent bug. Every promise is awaited, given a
  // .catch, or marked `void` on purpose. Needs type information, so it is limited to the app's source.
  {
    files: ["src/**/*.ts", "src/**/*.tsx"],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: { "@typescript-eslint/no-floating-promises": ["error", { ignoreVoid: true, ignoreIIFE: false }] },
  },
  // Photos here are blob: and data: URLs made on the phone (and the site is a static export with unoptimised
  // images), so next/image has nothing to optimise. A plain <img> is the right element.
  { rules: { "@next/next/no-img-element": "off" } },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "android/**",
    "scripts/**",
  ]),
]);

export default eslintConfig;
