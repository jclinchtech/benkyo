import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const __dirname = dirname(fileURLToPath(import.meta.url));
void __dirname;

const eslintConfig = [
  ...coreWebVitals,
  ...typescript,
  {
    ignores: [".next/**", "admin/.next/**", "out/**", "build/**", "next-env.d.ts", "admin/next-env.d.ts", "screenshots/**"],
  },
];

export default eslintConfig;
