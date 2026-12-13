import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

const config = [
  { ignores: [".next/**", "node_modules/**", "coverage/**", "e2e/**", "next-env.d.ts"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      // Menu photos come from the backend as plain URLs and have a fallback
      // handler; next/image's optimiser adds nothing for them.
      "@next/next/no-img-element": "off",
    },
  },
];

export default config;
