import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  {
    rules: {
      "react-hooks/error-boundaries": "off",
      "react-hooks/immutability": "off",
      "react-hooks/refs": "off",
      "react-hooks/set-state-in-effect": "off",
    },
  },
  // Shared infrastructure must not import a product. Keep product-specific
  // business rules out of sibling modules as well.
  ...["server", "presales", "spark", "website"].map((area) => ({
    files: ["lib/" + area + "/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: ["presales", "spark", "website"]
          .filter((product) => product !== area)
          .flatMap((product) => ["@/lib/" + product + "/**", "**/../" + product + "/**"]),
      }],
    },
  })),
  globalIgnores([".next/**", "dist/**", "lib/generated/**", "next-env.d.ts"]),
]);
