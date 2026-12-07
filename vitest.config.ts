import { defineConfig } from "vitest/config";

// The rollup build generates "virtual:images" from the PNGs in src/img and "virtual:sounds" from the WAVs in
// src/audio; tests only need them to resolve.
const virtualModules = ["virtual:images", "virtual:sounds"];
const stubVirtualModules = {
	name: "stub-virtual-modules",
	resolveId: (id: string) => virtualModules.indexOf(id) >= 0 ? "\0" + id : undefined,
	load: (id: string) => id.startsWith("\0") && virtualModules.indexOf(id.slice(1)) >= 0 ? "export default {};" : undefined
};

export default defineConfig({ plugins: [stubVirtualModules] });
