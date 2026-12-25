import tseslint from "typescript-eslint";

export default tseslint.config(
    { ignores: ["out/**", "node_modules/**"] },
    ...tseslint.configs.recommended,
    {
        rules: {
            "@typescript-eslint/no-explicit-any": "off",
            "@typescript-eslint/no-require-imports": "off"
        }
    }
);
