import { dropdown, flexible, label, LayoutDirection, store } from "openrct2-flexui";
import { RocketEffect, ROCKET_PAYLOAD_TYPES } from "../../fireworks/structures/effects/EmitterEffects/rocketEffect";
import { applyLoadColoursEditor, createEffectSizePresetRow, createLoadColoursEditor, createNamedColourPickerRows, createNumberRow, ExplanationParagraph, openEffectWindow } from "./effectWindowTemplate";
import { Effect, EffectType } from "../../fireworks/structures/Effect";
import { EffectSizeLimit } from "./effectWindowTemplate";
import { colouredButton } from "../ColouredButton";
import { Colour } from "openrct2-flexui";

/** The windows that edit a payload, given by the registry, which opens this window, so this one need not import it back. */
export interface PayloadEditors {
	forEffect(effect: Effect, onSave: (effect: Effect) => void, onClose?: () => void, sizeLimit?: EffectSizeLimit): void;
	forType(type: EffectType, onSave: (effect: Effect) => void, onClose?: () => void, sizeLimit?: EffectSizeLimit): void;
}

const explanation: ExplanationParagraph[] = [
	{ text: "A small rocket that accelerates upwards and\nbursts into a single effect at the end of its flight.", height: 28 },
	{ term: "Effect", description: "Payload fired at the end. Size limits:\nM for sphere, star, ring, diabolo and crackle;\nS for flying fish, palm and spray burst.\nMicro Burst uses normal limits.", height: 56 },
	{ term: "Edit", description: "Edit the selected burst effect", height: 14 },
	{ term: "Thrust Build Time", description: "Ticks for thrust to build from 0 to 3g", height: 14 },
	{ term: "Burn Time", description: "Length of the burn phase.", height: 14 },
	{ term: "Coast Time", description: "Ticks of unpowered climb, slowing under\ngravity, before the rocket bursts", height: 28 },
	{ term: "Trail Density", description: "Controls the density of the trail", height: 14 },
	{ term: "Trail Width", description: "Controls the width of the trail", height: 14 },
	{ term: "Trail Length", description: "Lifetime of trail particles (5-40 ticks)", height: 14 },
	{ term: "Tilt", description: "The angle in the vertical plane the rocket is\nfired towards. 0 = up, 90 = horizontal", height: 28 },
	{ term: "Azimuth", description: "The angle in the horizontal plane the rocket\nis fired towards.", height: 28 },
	{ term: "Randomness", description: "Steers the thrust off-course", height: 14 },
	{ term: "Head", description: "Colour of the rocket's head", height: 14 },
	{ term: "Trail 1-2", description: "Colours of the rocket's trail", height: 14 },
];

function getPayloadSizeLimit(type: EffectType): EffectSizeLimit {
	switch (type) {
		case EffectType.Sphere:
		case EffectType.Star:
		case EffectType.Ring:
		case EffectType.Diabolo:
		case EffectType.Crackle:
			return EffectSizeLimit.M;
		case EffectType.FlyingFish:
		case EffectType.Palm:
		case EffectType.SprayBurst:
			return EffectSizeLimit.S;
		default:
			return EffectSizeLimit.None;
	}
}

export function openRocketEffectWindow(effect: RocketEffect | undefined, onSave: (effect: Effect) => void, isEditing: boolean, onClose: (() => void) | undefined, payloadEditors: PayloadEditors): void
{
	const thrustBuildTime = store(effect?.thrustBuildTime ?? 10);
	const burnTime = store(effect?.burnTime ?? 40);
	const coastTime = store(effect?.coastTime ?? 40);
	const trailDensity = store(effect?.trailDensity ?? 0.5);
	const trailWidth = store(effect?.trailWidth ?? 2);
	const trailLength = store(effect?.trailLength ?? 30);
	const tilt = store(effect?.tilt ?? 0);
	const azimuth = store(effect?.azimuth ?? 0);
	const randomness = store(effect?.randomness ?? 10);
	const sizePresets = [
		{ label: "S", thrustBuildTime: 8, burnTime: 45, coastTime: 25, trailDensity: 0.35, trailWidth: 1, trailLength: 20 },
		{ label: "M", thrustBuildTime: 10, burnTime: 60, coastTime: 40, trailDensity: 0.5, trailWidth: 1.5, trailLength: 30 },
		{ label: "L", thrustBuildTime: 12, burnTime: 65, coastTime: 55, trailDensity: 0.65, trailWidth: 2, trailLength: 35 },
		{ label: "XL", thrustBuildTime: 15, burnTime: 75, coastTime: 70, trailDensity: 0.8, trailWidth: 2.5, trailLength: 40 }
	];
	const payload: Effect | undefined = effect?.payload;
	const colours = createLoadColoursEditor(effect?.colours, ["head", "trail1", "trail2"]);
	const colourRows = createNamedColourPickerRows("solid", colours, [
		{ key: "head", label: "Head", visibleOn: ["solid"] },
		{ key: "trail1", label: "Trail 1", visibleOn: ["solid"] },
		{ key: "trail2", label: "Trail 2", visibleOn: ["solid"] }
	]);

	const payloadItems = ["None", ...ROCKET_PAYLOAD_TYPES.map(type => String(type))];
	const payloadIndex = store(Math.max(0, payload ? payloadItems.indexOf(String(payload.type)) : 0));

	let handle: { close: () => void } | undefined;
	let isReopening = false;

	const buildRocket = (): RocketEffect => {
		applyLoadColoursEditor(colours, false);
		return new RocketEffect(colours.colours, thrustBuildTime.get(), burnTime.get(), coastTime.get(), payload, trailDensity.get(), trailWidth.get(), trailLength.get(), azimuth.get(), tilt.get(), randomness.get());
	};

	// Payload editors share this window's popup group, so close first and reopen with the result.
	const editPayload = (type: string | undefined): void => {
		const snapshot = buildRocket();
		const selectedType = type ?? (snapshot.payload ? String(snapshot.payload.type) : undefined);
		const selectedEffectType = selectedType ? ROCKET_PAYLOAD_TYPES.find(payloadType => String(payloadType) === selectedType) : undefined;
		const sizeLimit = selectedEffectType ? getPayloadSizeLimit(selectedEffectType) : EffectSizeLimit.None;
		isReopening = true;
		handle?.close();
		const reopen = (newPayload: Effect | undefined): void => {
			snapshot.payload = newPayload;
			openRocketEffectWindow(snapshot, onSave, isEditing, onClose, payloadEditors);
		};
		const keep = (): void => reopen(snapshot.payload);
		if (type === undefined) {
			reopen(undefined);
		}
		else if (snapshot.payload && String(snapshot.payload.type) === type) {
			payloadEditors.forEffect(snapshot.payload, saved => reopen(saved), keep, sizeLimit);
		}
		else {
			const effectType = selectedEffectType;
			if (!effectType) {
				reopen(snapshot.payload);
				return;
			}
			payloadEditors.forType(effectType, saved => reopen(saved), keep, sizeLimit);
		}
	};

	handle = openEffectWindow({
		title: "Rocket Effect",
		width: 340,
		height: 376,
		saveText: isEditing ? "Update Effect" : "Add Effect",
		explanation,
		onClose: () => {
			if (isReopening) {
				isReopening = false;
				return;
			}
			onClose?.();
		},
		content: [
			flexible({
				direction: LayoutDirection.Horizontal,
				height: 14,
				content: [
					label({ text: "Effect", width: 60, height: 14 }),
					dropdown({
						items: payloadItems,
						selectedIndex: payloadIndex,
						onChange: index => editPayload(index === 0 ? undefined : payloadItems[index]),
						width: 160,
						height: 14
					}),
					colouredButton({
						text: "Edit",
						width: 40,
						height: 14,
						colour: Colour.Grey, colourDark: Colour.Black, colourLight: Colour.White,
						onClick: () => {
							if (payload) editPayload(String(payload.type));
						}
					})
				]
			}),
			createEffectSizePresetRow(sizePresets, preset => {
				thrustBuildTime.set(preset.thrustBuildTime);
				burnTime.set(preset.burnTime);
				coastTime.set(preset.coastTime);
				trailDensity.set(preset.trailDensity);
				trailWidth.set(preset.trailWidth);
				trailLength.set(preset.trailLength);
			}),
			createNumberRow("Thrust Build Time", thrustBuildTime, 5, 20),
			createNumberRow("Burn Time", burnTime, 40, 80),
			createNumberRow("Coast Time", coastTime, 0, 80),
			createNumberRow("Trail Density", trailDensity, 0, 1, 0.05),
			createNumberRow("Trail Width", trailWidth, 0, 10, 0.5),
			createNumberRow("Trail Length", trailLength, 5, 40, 1),
			createNumberRow("Tilt (0=up, 90=horiz)", tilt, 0, 180, 2),
			createNumberRow("Azimuth (0=Y, 90=X)", azimuth, -360, 360, 5),
			createNumberRow("Randomness", randomness, 0, 100),
			...colourRows
		],
		onSave: () => {
			onSave(buildRocket());
		}
	});
}
