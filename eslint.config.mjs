import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

const unusedVars = ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }];

export default tseslint.config(
  { ignores: ["dist", "storage", "_backup", "node_modules"] },
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended, reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
    plugins: { "react-refresh": reactRefresh },
    rules: {
      "@typescript-eslint/no-unused-vars": unusedVars,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
    },
  },
  {
    // Route table and context modules intentionally export hooks/helpers next to components.
    files: ["src/router.tsx", "src/site/SiteData.tsx", "src/pages/admin/AdminLayout.tsx", "src/components/site/Accent.tsx", "src/admin/feedback.tsx"],
    rules: { "react-refresh/only-export-components": "off" },
  },
  {
    files: ["server/**/*.ts", "scripts/**/*.mjs", "vite.config.ts"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: globals.node },
    rules: { "@typescript-eslint/no-unused-vars": unusedVars },
  }
);
