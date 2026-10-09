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

let storedWaterIdentifier: string | undefined = undefined;

function getLoadedWaterIdentifier(): string | undefined
{
	const currentWater = objectManager.getObject("water", 0);
	return currentWater ? currentWater.identifier : undefined;
}

export function loadDefaultPalette(): void
{
	// Only capture the original water once, so repeated calls don't overwrite it with the palette's own identifier.
	if (storedWaterIdentifier === undefined)
	{
		storedWaterIdentifier = getLoadedWaterIdentifier();
	}

	if (getLoadedWaterIdentifier() === "rct2.water.wtrcyan")
	{
		return;
	}

	objectManager.unload("water", 0);
	objectManager.load("rct2.water.wtrcyan");
}

export function restorePalette(): void
{
	if (!storedWaterIdentifier || getLoadedWaterIdentifier() === storedWaterIdentifier)
	{
		return;
	}

	objectManager.unload("water", 0);
	objectManager.load(storedWaterIdentifier);
}

export function canRestorePalette(): boolean
{
	return storedWaterIdentifier !== undefined && getLoadedWaterIdentifier() !== storedWaterIdentifier;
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

/**
 * Rotates a direction given as (azimuth, tilt) - using the spherical convention of
 * tilt = angle from straight up, azimuth = angle around it -
 * by an additional azimuth/tilt, via a proper 3D rotation (tilt around X, then azimuth around Z).
 */
export function RotatePolarAngles(azimuthDeg: number, tiltDeg: number, addAzimuthDeg: number, addTiltDeg: number): { azimuth: number; tilt: number } {
	if (addAzimuthDeg === 0 && addTiltDeg === 0) {
		return { azimuth: azimuthDeg, tilt: tiltDeg };
	}

	const tiltRad = DegreeToRad(tiltDeg);
	const azimuthRad = DegreeToRad(azimuthDeg);
	const x = Math.sin(azimuthRad) * Math.sin(tiltRad);
	const y = Math.cos(azimuthRad) * Math.sin(tiltRad);
	const z = Math.cos(tiltRad);

	const addTiltRad = DegreeToRad(addTiltDeg);
	const addAzimuthRad = DegreeToRad(addAzimuthDeg);
	const y2 = y * Math.cos(addTiltRad) - z * Math.sin(addTiltRad);
	const z2 = y * Math.sin(addTiltRad) + z * Math.cos(addTiltRad);
	const x2 = x;
	const x3 = x2 * Math.cos(addAzimuthRad) - y2 * Math.sin(addAzimuthRad);
	const y3 = x2 * Math.sin(addAzimuthRad) + y2 * Math.cos(addAzimuthRad);
	const z3 = z2;

	return {
		azimuth: RadToDegree(Math.atan2(x3, y3)),
		tilt: RadToDegree(Math.acos(Math.max(-1, Math.min(1, z3))))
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