import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // pdf.js-Worker (aus pdfjs-dist kopiert, minifiziert)
    "public/pdf.worker.min.mjs",
    // und seine Zusatzdateien (ebenso kopiert)
    "public/pdfjs/**",
  ]),
  // Die vollständigen Aufgabenpools sind nur über /api/pool zu haben – nie ins Browser-Bundle
  {
    files: ["components/**", "app/**/page.tsx", "app/**/layout.tsx", "lib/**/*.tsx"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ group: ["**/situation-rooms/pools", "./pools", "../pools"], message: "pools.ts gehört auf den Server – Pool über /api/pool laden." }] }],
    },
  },
]);

export default eslintConfig;
