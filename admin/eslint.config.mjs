import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Restoring state from localStorage and fetch-then-set flows legitimately set state in effects
      "react-hooks/set-state-in-effect": "warn",
      // Plain <img> is used for Cloudinary images and local upload previews
      "@next/next/no-img-element": "off",
    },
  },
  {
    rules: {
      // Restoring state from localStorage and fetch-then-set flows legitimately set state in effects
      "react-hooks/set-state-in-effect": "warn",
      // Plain <img> is used for Cloudinary/remote images that are already optimised
      "@next/next/no-img-element": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
