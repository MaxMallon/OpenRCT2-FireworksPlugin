// The Fireworks Sounds plugin: holds the sounds of the Fireworks plugin and loads them once, for as long as the game runs.
// It is intransient, so it is not stopped when another park is opened, and the sounds stay loaded. On its own it does
// nothing: the Fireworks plugin asks for the sounds with the SendFireworkAudioID action, and gets them back with its own
// ReceiveFireworkAudioID action. Built from the same source as the Fireworks plugin, as both go by the order of the sounds.
import soundData from "virtual:sounds";
import { pluginAuthor, pluginVersion } from "./pluginInfo";
import { soundNames } from "./audio/sounds";
import { receiveSoundsAction, sendSoundsAction, SoundPackHost, SoundPackLoader } from "./audio/soundPackLoader";

const progressWindow = "fireworks-sounds-loading";
const progressLabel = "progress";

function progressText(done: number, total: number): string {
	return `Loading firework sounds... ${done} / ${total}`;
}

const host: SoundPackHost = {
	sounds: () => soundNames.map(name => ({ name, data: soundData[name] })),
	loadSound: base64Wav => audio.loadSound(base64Wav),
	later: run => { context.setTimeout(run, 0); },
	isPaused: () => context.paused,
	setPaused: paused => { context.paused = paused; },
	showProgress: (done, total) => {
		const open = ui.getWindow(progressWindow);
		if (open) {
			open.findWidget<LabelWidget>(progressLabel).text = progressText(done, total);
			return;
		}
		ui.openWindow({
			classification: progressWindow,
			title: "Fireworks",
			width: 220,
			height: 40,
			widgets: [{ type: "label", name: progressLabel, x: 10, y: 22, width: 200, height: 14, text: progressText(done, total) }]
		});
	},
	closeProgress: () => ui.closeWindows(progressWindow),
	send: args => context.executeAction(receiveSoundsAction, args),
	now: () => Date.now(),
	log: message => console.log(message)
};

function main(): void {
	const loader = new SoundPackLoader(host);
	context.registerAction<object>(sendSoundsAction, () => ({}), () => {
		loader.request();
		return {};
	});
}

registerPlugin({
	name: "Fireworks Sounds",
	version: pluginVersion,
	authors: [pluginAuthor],
	type: "intransient",
	licence: "MIT",
	targetApiVersion: 127,
	main
});

