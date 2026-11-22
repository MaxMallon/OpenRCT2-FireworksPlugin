import { getMainWindowBounds } from "../ui/windowState";

//contains random helpers for bits and bobs

export function deepEqual(left: unknown, right: unknown): boolean
{
	if (left === right) return true;
	if (typeof left !== "object" || left === null || typeof right !== "object" || right === null) return false;
	if (Array.isArray(left) || Array.isArray(right))
	{
		if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
		for (let index = 0; index < left.length; index++)
		{
			if (!deepEqual(left[index], right[index])) return false;
		}
		return true;
	}

	const leftRecord = left as { [key: string]: unknown };
	const rightRecord = right as { [key: string]: unknown };
	const leftKeys = Object.keys(leftRecord);
	const rightKeys = Object.keys(rightRecord);
	if (leftKeys.length !== rightKeys.length) return false;
	for (const key of leftKeys)
	{
		if (!Object.prototype.hasOwnProperty.call(rightRecord, key) || !deepEqual(leftRecord[key], rightRecord[key])) return false;
	}
	return true;
}

const editingPaletteIdentifier = "rct2.water.wtrcyan";

// The park's own water object while the plugin has the editing palette loaded in its place.
let storedWaterIdentifier: string | undefined = undefined;
// Whether the editing palette is meant to be showing instead of the park's own.
let editingPaletteWanted = false;
// Whether the loaded editing palette was put there by the plugin, rather than being the park's own water.
let editingPaletteLoadedByPlugin = false;

function getLoadedWaterIdentifier(): string | undefined
{
	const currentWater = objectManager.getObject("water", 0);
	return currentWater ? currentWater.identifier : undefined;
}

/**
 * Loads a water object in place of the current one and returns whether it is now loaded.
 * When the object is not available on this computer, the one that was loaded is put back.
 */
function swapWaterObject(identifier: string): boolean
{
	const previous = getLoadedWaterIdentifier();
	if (previous === identifier) return true;

	objectManager.unload("water", 0);
	objectManager.load(identifier);
	if (getLoadedWaterIdentifier() === identifier) return true;

	if (previous && getLoadedWaterIdentifier() === undefined)
	{
		objectManager.load(previous);
	}
	return false;
}

function showEditingPalette(): void
{
	// Whatever is loaded is the park's own water, unless the plugin loaded the editing palette itself.
	// The park's water may have changed since the editing palette was last shown.
	if (!editingPaletteLoadedByPlugin)
	{
		const loaded = getLoadedWaterIdentifier();
		storedWaterIdentifier = loaded === editingPaletteIdentifier ? undefined : loaded;
	}

	if (storedWaterIdentifier !== undefined && swapWaterObject(editingPaletteIdentifier))
	{
		editingPaletteLoadedByPlugin = true;
	}
}

/** Puts the park's own water object back; returns whether it is the one loaded afterwards. */
function showParkPalette(): boolean
{
	if (!editingPaletteLoadedByPlugin || !storedWaterIdentifier) return false;
	if (!swapWaterObject(storedWaterIdentifier)) return false;
	editingPaletteLoadedByPlugin = false;
	return true;
}

export function loadDefaultPalette(): void
{
	editingPaletteWanted = true;
	showEditingPalette();
}

export function restorePalette(): void
{
	editingPaletteWanted = false;
	showParkPalette();
}

export function canRestorePalette(): boolean
{
	return editingPaletteLoadedByPlugin && storedWaterIdentifier !== undefined;
}

/**
 * Puts the park's own palette back for the duration of a save, so the park is never stored with the editing palette.
 * Returns whether resumeEditingPaletteAfterSave() has to be called once the save is done.
 */
export function suspendEditingPaletteForSave(): boolean
{
	if (!editingPaletteWanted || !canRestorePalette()) return false;
	return showParkPalette();
}

/** Shows the editing palette again after a save, if it is still wanted. */
export function resumeEditingPaletteAfterSave(): void
{
	if (editingPaletteWanted) showEditingPalette();
}

export function AddNewsMessage(message: string, target: number): void
{
	let messageDesc: ParkMessageDesc = { type: "attraction", text: message, subject: target };
    park.postMessage(messageDesc);
}

export function RemoveNewsMessageIfMessageCorrect( message: string): void
{
	for (var pm = park.messages.length; pm > 0; pm--) { 
		if (park.messages[pm-1].text === message) {
			park.messages[pm-1].remove();
			return;
		}
	}
}

export function ticksToTimeString(ticks: number): string
{
	const normalizedTicks = isFinite(ticks) ? Math.max(0, Math.floor(ticks)) : 0;
	const totalSeconds = Math.floor(normalizedTicks / 40);
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	const ticksRemainder = normalizedTicks % 40;
	const pad = (num: number, length: number) => {
		const text = num.toString();
		return text.length >= length ? text : Array(length - text.length + 1).join("0") + text;
	};
	return `${pad(minutes, 2)}m${pad(seconds, 2)}s${pad(ticksRemainder, 2)}t`;
}


export const zScaleOffset = 1.1; //The z-scale units seem slightly smaller than the XY, for some reason. This offsets it roughly again. 
export const tilePerSecond = 49427; //measured/from c++ code, velocity needed to travel 1 tile in 1 second roughly
export const counterGravity1sec = 40 * 5041; //measured/from c++ code, upwards velocity needed to counter gravity's effects for 1 second
export const tileSize = 32; //Units of movement per tile
export const UNITS_PER_WORLD_UNIT = 65536; // the game stores particle velocity as 16.16 fixed point
export const TICKS_PER_SECOND = 40;
	

//Transform degrees to radians
export function DegreeToRad(angle: number): number {
	return angle * Math.PI / 180;
}

//Transform radians to degrees
export function RadToDegree(angle: number): number {
	return angle * 180 / Math.PI;
}

export interface EntityOrientation {
	azimuth: number;
	tilt: number;
	roll: number;
}

// Vehicle orientation is not exposed by the scripting API yet. Replace these
// neutral values (or hardcode test angles) when its conventions are known.
export function GetAzimuthFromVehicle(_id: number): number { return 0; }
export function GetTiltFromVehicle(_id: number): number { return 0; }
export function GetRollFromVehicle(_id: number): number { return 0; }

type OrientationValue = {
	azimuth?: unknown;
	tilt?: unknown;
	yaw?: unknown;
	pitch?: unknown;
	roll?: unknown;
	x?: unknown;
	y?: unknown;
	z?: unknown;
};

/** Reads the current entity direction or the vehicle orientation adapter. */
export function getEntityOrientation(entity: Entity): EntityOrientation | undefined
{
	if (entity.type === "car" && entity.id !== null) {
		const result = {
			azimuth: GetAzimuthFromVehicle(entity.id),
			tilt: GetTiltFromVehicle(entity.id),
			roll: GetRollFromVehicle(entity.id)
		};
		console.log(`[Fireworks orientation] entity=${entity.id} type=car resolved=azimuth=${result.azimuth},tilt=${result.tilt},roll=${result.roll}`);
		return result;
	}
	const extended = entity as Entity & { orientation?: unknown; direction?: unknown };
	const report = (result: EntityOrientation | undefined): EntityOrientation | undefined => {
		const orientation = extended.orientation;
		const orientationText = orientation !== null && typeof orientation === "object"
			? JSON.stringify(orientation)
			: String(orientation);
		console.log(`[Fireworks orientation] entity=${String(entity.id)} type=${String(entity.type)} direction=${String(extended.direction)} orientation=${orientationText} resolved=${result ? `azimuth=${result.azimuth},tilt=${result.tilt},roll=${result.roll}` : "none"}`);
		return result;
	};
	const orientation = extended.orientation !== null && typeof extended.orientation === "object"
		? extended.orientation as OrientationValue
		: undefined;
	if (orientation) {
		const azimuth = typeof orientation.azimuth === "number"
			? orientation.azimuth
			: typeof orientation.yaw === "number" ? orientation.yaw : undefined;
		const tilt = typeof orientation.tilt === "number"
			? orientation.tilt
			: typeof orientation.pitch === "number" ? orientation.pitch : undefined;
		if (azimuth !== undefined && tilt !== undefined) return report({ azimuth, tilt, roll: typeof orientation.roll === "number" ? orientation.roll : 0 });

		if (typeof orientation.x === "number" && typeof orientation.y === "number" && typeof orientation.z === "number") {
			const length = Math.sqrt(orientation.x * orientation.x + orientation.y * orientation.y + orientation.z * orientation.z);
			if (length > 0) {
				return report({
					azimuth: Math.atan2(orientation.x, orientation.y) * 180 / Math.PI,
					tilt: Math.acos(Math.max(-1, Math.min(1, orientation.z / length))) * 180 / Math.PI,
					roll: 0
				});
			}
		}
	}

	if (typeof extended.direction === "number" && isFinite(extended.direction)) {
		return report({ azimuth: (1 - extended.direction) * 90, tilt: 0, roll: 0 });
	}
	if (typeof extended.direction === "string") {
		const directionAngles: { [key: string]: number } = {
			north: 90,
			east: 0,
			south: -90,
			west: 180
		};
		const azimuth = directionAngles[extended.direction.toLowerCase()];
		if (azimuth !== undefined) return report({ azimuth, tilt: 0, roll: 0 });
	}

	return report(undefined);
}

/**
 * Rotates a direction given as (azimuth, tilt) - using the spherical convention of
 * tilt = angle from straight up, azimuth = angle around it -
 * by a 3D rotation (roll around Y, tilt around X, then azimuth around Z).
 */
export function RotatePolarAngles(azimuthDeg: number, tiltDeg: number, addAzimuthDeg: number, addTiltDeg: number, addRollDeg: number = 0): { azimuth: number; tilt: number } {
	if (addAzimuthDeg === 0 && addTiltDeg === 0 && addRollDeg === 0) {
		return { azimuth: azimuthDeg, tilt: tiltDeg };
	}

	const tiltRad = DegreeToRad(tiltDeg);
	const azimuthRad = DegreeToRad(azimuthDeg);
	const x = Math.sin(azimuthRad) * Math.sin(tiltRad);
	const y = Math.cos(azimuthRad) * Math.sin(tiltRad);
	const z = Math.cos(tiltRad);

	const rotated = RotateVectorByPolarAngles({ x, y, z }, addAzimuthDeg, addTiltDeg, addRollDeg);

	return {
		azimuth: RadToDegree(Math.atan2(rotated.x, rotated.y)),
		tilt: RadToDegree(Math.acos(Math.max(-1, Math.min(1, rotated.z))))
	};
}

/** Vehicle-local roll around Y, tilt around X, then azimuth around Z, all in degrees. */
export function RotateVectorByPolarAngles(vector: CoordsXYZ, addAzimuthDeg: number, addTiltDeg: number, addRollDeg: number = 0): CoordsXYZ {
	const tilt = DegreeToRad(addTiltDeg);
	const azimuth = DegreeToRad(addAzimuthDeg);
	const roll = DegreeToRad(addRollDeg);
	const x1 = vector.x * Math.cos(roll) + vector.z * Math.sin(roll);
	const z1 = -vector.x * Math.sin(roll) + vector.z * Math.cos(roll);
	const y2 = vector.y * Math.cos(tilt) - z1 * Math.sin(tilt);
	const z2 = vector.y * Math.sin(tilt) + z1 * Math.cos(tilt);
	return {
		x: x1 * Math.cos(azimuth) - y2 * Math.sin(azimuth),
		y: x1 * Math.sin(azimuth) + y2 * Math.cos(azimuth),
		z: z2
	};
}

/**
 * Spherically interpolates between two (azimuth, tilt) directions by converting each to a unit
 * vector and slerping along the great-circle arc between them, then converting back.
 * Lerping azimuth/tilt directly is prone to gimbal lock: azimuth becomes meaningless near the
 * poles (tilt = 0/180) so a naive lerp can spin the wrong way or jump, whereas slerping the
 * underlying vectors always takes the shortest, smooth path regardless of tilt.
 */
export function SlerpTiltAzimuth(azimuthDeg1: number, tiltDeg1: number, azimuthDeg2: number, tiltDeg2: number, t: number): { azimuth: number; tilt: number } {
	if (t <= 0) return { azimuth: azimuthDeg1, tilt: tiltDeg1 };
	if (t >= 1) return { azimuth: azimuthDeg2, tilt: tiltDeg2 };
	if (azimuthDeg1 === azimuthDeg2 && tiltDeg1 === tiltDeg2) return { azimuth: azimuthDeg1, tilt: tiltDeg1 };

	const tiltRad1 = DegreeToRad(tiltDeg1);
	const azimuthRad1 = DegreeToRad(azimuthDeg1);
	const x1 = Math.sin(azimuthRad1) * Math.sin(tiltRad1);
	const y1 = Math.cos(azimuthRad1) * Math.sin(tiltRad1);
	const z1 = Math.cos(tiltRad1);

	const tiltRad2 = DegreeToRad(tiltDeg2);
	const azimuthRad2 = DegreeToRad(azimuthDeg2);
	const x2 = Math.sin(azimuthRad2) * Math.sin(tiltRad2);
	const y2 = Math.cos(azimuthRad2) * Math.sin(tiltRad2);
	const z2 = Math.cos(tiltRad2);

	const dot = Math.max(-1, Math.min(1, x1 * x2 + y1 * y2 + z1 * z2));
	const theta = Math.acos(dot);

	let x: number, y: number, z: number;
	if (theta < 1e-6) {
		// Directions are (near) identical - plain lerp is stable and avoids dividing by ~0 below.
		x = x1 + (x2 - x1) * t;
		y = y1 + (y2 - y1) * t;
		z = z1 + (z2 - z1) * t;
	} else {
		const sinTheta = Math.sin(theta);
		const w1 = Math.sin((1 - t) * theta) / sinTheta;
		const w2 = Math.sin(t * theta) / sinTheta;
		x = x1 * w1 + x2 * w2;
		y = y1 * w1 + y2 * w2;
		z = z1 * w1 + z2 * w2;
	}

	const len = Math.sqrt(x * x + y * y + z * z) || 1;
	z /= len;

	return {
		azimuth: RadToDegree(Math.atan2(x / len, y / len)),
		tilt: RadToDegree(Math.acos(Math.max(-1, Math.min(1, z))))
	};
}

export function isEditorWindowObscuringCenter(): boolean {
	const bounds = getMainWindowBounds();
	if (!bounds) return false;

	const screenCenterX = ui.width / 2;
	const screenCenterY = ui.height / 2;

	return bounds.x < screenCenterX && bounds.x + bounds.width > screenCenterX &&
	       bounds.y < screenCenterY && bounds.y + bounds.height > screenCenterY;
}

export function GetFireworkTestLocation(height: number) : CoordsXY{
	var pos = ui.mainViewport.getCentrePosition();
	let newx = pos.x;
	let newy = pos.y;
	switch(ui.mainViewport.rotation){		
		case 0:
			newx += height;
			newy += height;
		break;
		case 1:					
			newx -= height;
			newy += height;
		break;
		case 2:					
			newx -= height;
			newy -= height;
		break;
		case 3:
			newx += height;
			newy -= height;
		break;		
	}
	return {x: newx, y: newy};
}