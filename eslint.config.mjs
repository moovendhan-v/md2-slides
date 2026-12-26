import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextVitals,
  ...nextTs,
  // New in eslint-config-next 16 (React Compiler checks). Warnings until the studio's hooks are
  // reworked for them; turning them into errors in a framework upgrade would mean rewriting ~35 hooks.
  {
    files: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
    rules: {
      "react-hooks/refs": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/immutability": "warn",
    },
  },
  // CommonJS files (the VS Code test suite runs in the extension host).
  { files: ["**/*.cjs"], rules: { "@typescript-eslint/no-require-imports": "off" } },
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      ".open-next/**",
      ".wrangler/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "src/engine/wasm/pkg/**",
      "crates/**",
      "vscode-extension/dist/**",
      "public/player/**",
      // Someone else's, already built.
      "public/voice/kokoro-*.js",
      "packages/*/dist/**",
      "**/.vscode-test/**",
    ],
  },
];

export default eslintConfig;
