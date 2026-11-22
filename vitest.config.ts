import { defineConfig } from "vitest/config";

// The rollup build generates "virtual:images" from the PNGs in src/img; tests only need it to resolve.
const stubVirtualImages = {
	name: "stub-virtual-images",
	resolveId: (id: string) => id === "virtual:images" ? "\0virtual:images" : undefined,
	load: (id: string) => id === "\0virtual:images" ? "export default {};" : undefined
};

export default defineConfig({ plugins: [stubVirtualImages] });
