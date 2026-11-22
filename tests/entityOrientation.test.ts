import { describe, expect, it } from "vitest";
import { getEntityOrientation, RotatePolarAngles, RotateVectorByPolarAngles } from "../src/fireworks/helpers";

const direction = (azimuth: number, tilt: number): CoordsXYZ => {
	const a = azimuth * Math.PI / 180;
	const t = tilt * Math.PI / 180;
	return { x: Math.sin(a) * Math.sin(t), y: Math.cos(a) * Math.sin(t), z: Math.cos(t) };
};

const expectVector = (actual: CoordsXYZ, expected: CoordsXYZ) => {
	expect(actual.x).toBeCloseTo(expected.x, 8);
	expect(actual.y).toBeCloseTo(expected.y, 8);
	expect(actual.z).toBeCloseTo(expected.z, 8);
};

describe("entity orientation", () => {
	it("uses neutral vehicle placeholders and preserves peep directions", () => {
		expect(getEntityOrientation({ type: "car", id: 7 } as Entity)).toEqual({ azimuth: 0, tilt: 0, roll: 0 });
		for (const [heading, azimuth] of [[0, 90], [1, 0], [2, -90], [3, -180]]) {
			expect(getEntityOrientation({ type: "staff", id: 8, direction: heading } as Entity))
				.toEqual({ azimuth, tilt: 0, roll: 0 });
		}
	});

	it("rotates around roll, tilt and azimuth axes in that order", () => {
		const up = { x: 0, y: 0, z: 1 };
		expectVector(RotateVectorByPolarAngles(up, 0, 0, 90), { x: 1, y: 0, z: 0 });
		expectVector(RotateVectorByPolarAngles(up, 0, 90, 0), { x: 0, y: -1, z: 0 });
		expectVector(RotateVectorByPolarAngles({ x: 1, y: 0, z: 0 }, 90, 0, 0), { x: 0, y: 1, z: 0 });
		expectVector(RotateVectorByPolarAngles(up, 90, 90, 90), { x: 0, y: 1, z: 0 });
	});

	it("uses the same three-axis transform for angles and offsets", () => {
		for (const [azimuth, tilt, roll] of [[90, 0, 0], [0, 60, 0], [0, 0, 90], [37, 51, -28]]) {
			const result = RotatePolarAngles(25, 47, azimuth, tilt, roll);
			expectVector(direction(result.azimuth, result.tilt), RotateVectorByPolarAngles(direction(25, 47), azimuth, tilt, roll));
		}
		expect(RotatePolarAngles(123, 0, 0, 0, 0)).toEqual({ azimuth: 123, tilt: 0 });
	});
});
