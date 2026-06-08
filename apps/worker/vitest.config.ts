import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL("../..", import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@aictx/core": `${root}/packages/core/src/index.ts`,
      "@aictx/mcp": `${root}/packages/mcp/src/index.ts`,
      "@aictx/schema": `${root}/packages/schema/src/index.ts`
    }
  }
});
