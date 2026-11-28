/**
 * The duck entity, which is not in @openrct2/types yet. Copied from the openrct2.d.ts of the OpenRCT2 build that has it;
 * replace it with the types package once that has it.
 */
interface Duck extends Entity {
	/** Whether the duck's position is frozen in place. The duck will not move, but its animation keeps playing unless `animationFrozen` is also set. */
	positionFrozen: boolean;
	/** Whether the duck's animation is frozen. Requires the position to be frozen as well. */
	animationFrozen: boolean;
	/** The orientation of the duck, from 0 to 31. */
	orientation: number;
	/** The current frame offset in the duck's animation. */
	animationFrame: number;
	/** The animation the duck is currently exhibiting. */
	animation: DuckAnimation;
}

type DuckAnimation = "flyToWater" | "swim" | "drink" | "doubleDrink" | "flyAway";

interface GameMap {
	getAllEntities(type: "duck"): Duck[];
}
