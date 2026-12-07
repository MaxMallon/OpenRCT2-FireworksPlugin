import resolve from "@rollup/plugin-node-resolve";
import terser from "@rollup/plugin-terser";
import typescript from "@rollup/plugin-typescript";
import { exec } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { homedir } from "node:os";
import { promisify } from "node:util";
import { muffledVariants } from "./tools/soundVariants.mjs";


const options =
{
	/**
	 * Change the file names of the output files here: the Fireworks plugin, and the Fireworks Sounds plugin that
	 * holds the sounds and loads them once for as long as the game runs.
	 */
	filename: "Fireworks_Plugin.js",
	soundsFilename: "Fireworks_Sounds.js",

	/**
	 * Determines in what build mode the plugin should be build. The default here takes
	 * from the environment (ex. CLI arguments) with "development" as fallback.
	 */
	build: process.env.BUILD || "development"
};

/**
 * Tip: if you change the path here to your personal user folder,
 * you can ignore this change in git with:
 * ```
 * > git update-index --skip-worktree rollup.config.js
 * ```
 * To accept changes on this file again, use:
 * ```
 * > git update-index --no-skip-worktree rollup.config.js
 * ```
 */
async function getOutput(filename)
{
	if (options.build !== "development")
	{
		return `./dist/${filename}`;
	}

	const platform = process.platform;
	const pluginPath = `OpenRCT2/plugin/${filename}`;

	if (platform === "win32") // Windows
	{
		const { stdout } = await promisify(exec)("powershell -command \"[Environment]::GetFolderPath('MyDocuments')\"");
		return `${stdout.trim()}/${pluginPath}`;
	}
	else if (platform === "darwin") // MacOS
	{
		return `${homedir()}/Library/Application Support/${pluginPath}`;
	}
	else // Linux
	{
		const configFolder = process.env.XDG_CONFIG_HOME || `${homedir()}/.config`;
		return `${configFolder}/${pluginPath}`;
	}
}


/**
 * Provides a virtual module (ex. "virtual:images"): an object with, for every name in an
 * enum (ex. ImageMoniker in src/img/images.ts), the base64 of the file <name><extension>
 * found anywhere under the folder. The build fails when a name has no file or more than
 * one, or when `check` returns an error message for a file. With `variants`, every name has a list instead: the base64
 * of the file, then of each file `variants` makes from it.
 * @param {{ moduleId: string, folder: string, enumFile: string, enumName: string, extension: string,
 *   check?: (data: Buffer) => string | undefined, variants?: (data: Buffer) => Buffer[] }} options
 * @returns {import("rollup").Plugin}
 */
function assetMonikers({ moduleId, folder, enumFile, enumName, extension, check, variants })
{
	const resolvedId = "\0" + moduleId;
	const dir = path.resolve(folder);
	const enumPath = path.join(dir, enumFile);

	return {
		name: `asset-monikers:${moduleId}`,
		resolveId(id)
		{
			return (id === moduleId) ? resolvedId : null;
		},
		async load(id)
		{
			if (id !== resolvedId)
			{
				return null;
			}
			this.addWatchFile(enumPath);
			const source = await readFile(enumPath, "utf8");
			const body = source.match(new RegExp(`enum\\s+${enumName}\\s*\\{([^}]*)\\}`));
			if (!body)
			{
				this.error(`No "enum ${enumName}" found in ${enumPath}`);
			}
			const names = [...body[1].matchAll(/["']?(\w+)["']?\s*(?:=[^,]*)?,?/g)].map(m => m[1]);

			const files = (await readdir(dir, { recursive: true }))
				.filter(file => file.endsWith(extension))
				.map(file => path.join(dir, file));

			const assets = {};
			for (const name of names)
			{
				const matches = files.filter(file => path.basename(file) === name + extension);
				if (matches.length !== 1)
				{
					this.error(`${enumName} "${name}" needs exactly one ${name}${extension} under ${dir}, found ${matches.length}`);
				}
				this.addWatchFile(matches[0]);
				const data = await readFile(matches[0]);
				const problem = check?.(data);
				if (problem)
				{
					this.error(`${matches[0]}: ${problem}`);
				}
				assets[name] = variants ? [data, ...variants(data)].map(file => file.toString("base64")) : data.toString("base64");
			}
			return `export default ${JSON.stringify(assets)};`;
		}
	};
}


/**
 * Returns why a file is not an uncompressed 16 bit PCM .wav, or undefined when it is.
 * @param {Buffer} data
 */
function checkWav(data)
{
	if (data.length < 12 || data.toString("ascii", 0, 4) !== "RIFF" || data.toString("ascii", 8, 12) !== "WAVE")
	{
		return "not a RIFF/WAVE file";
	}
	// Walk the chunks to the "fmt " chunk; chunks are padded to an even size.
	for (let offset = 12; offset + 8 <= data.length; )
	{
		const chunkId = data.toString("ascii", offset, offset + 4);
		const chunkSize = data.readUInt32LE(offset + 4);
		if (chunkId === "fmt ")
		{
			if (chunkSize < 16 || offset + 24 > data.length)
			{
				return "fmt chunk is too short";
			}
			const format = data.readUInt16LE(offset + 8);
			const bits = data.readUInt16LE(offset + 22);
			if (format !== 1)
			{
				return `audio format ${format} is not uncompressed PCM (1)`;
			}
			if (bits !== 16)
			{
				return `${bits} bit samples, only 16 bit is supported`;
			}
			return undefined;
		}
		offset += 8 + chunkSize + (chunkSize & 1);
	}
	return "no fmt chunk";
}


/**
 * The build of one plugin file.
 * @returns {Promise<import("rollup").RollupOptions>}
 */
async function pluginConfig(input, filename, name)
{
	return {
		input,
		output: {
			file: await getOutput(filename),
			format: "iife",
			name,
			compact: true
		},
		treeshake: "smallest",
		plugins: [
			assetMonikers({ moduleId: "virtual:images", folder: "src/img", enumFile: "images.ts", enumName: "ImageMoniker", extension: ".png" }),
			assetMonikers({ moduleId: "virtual:sounds", folder: "src/audio", enumFile: "sounds.ts", enumName: "SoundMoniker", extension: ".wav", check: checkWav, variants: muffledVariants }),
			resolve(),
			typescript(),
			terser({
				compress: {
					passes: 5,
					toplevel: true,
					unsafe: true
				},
				format: {
					comments: false,
					quote_style: 1,
					wrap_iife: true,
					beautify: (options.build === "development"),
				}
			})
		]
	};
}

/**
 * The Fireworks plugin, which runs in the park, and the Fireworks Sounds plugin with the sounds.
 * @type {import("rollup").RollupOptions[]}
 */
export default [
	await pluginConfig("./src/plugin.ts", options.filename, "FireworksPlugin"),
	await pluginConfig("./src/soundPack.ts", options.soundsFilename, "FireworksSounds")
];
