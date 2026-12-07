import { Colour } from "openrct2-flexui";

// The base64 of src/img/**/<name>.png for every name in ImageMoniker, made at build time
// by the imageMonikers plugin in rollup.config.js. Add an image by dropping in the file
// and adding its name to the enum.
import imageData from "virtual:images";

enum ImageMoniker {
    "groundEffectTab",
    "launchSiteTab",
    "loadTab",
    "sequenceTab",
    "shellTab",
    "showTab",
    "arrowLeft",
    "arrowRight",
    "banner1",
    "banner2",
    "banner3",
    "ascendLoadsPresent",
    "effectSphere",
    "effectDiabolo",
    "effectStar",
    "effectRing",
    "effectPalm",
    "effectSprayBurst",
    "effectShellOfShells",
    "effectMicroBurst",
    "effectCrackle",
    "effectFlyingFish",
    "effectSprayMine",
    "effectSprayFan",
    "effectCometMine",
    "effectCometFan",
    "effectFountain",
    "effectWisp",
    "effectPrecisionBurst",
    "effectRomanCandle",
    "effectBattery",
    "effectRocket",
    "effectScreamer",
    "effectUnknown",
    "fanOneSiteFlat",
    "fanOneSiteConcave",
    "fanOneSiteConvex",
    "fanOneSiteDiagonalLeft",
    "fanOneSiteDiagonalRight",
    "fanMultiSiteFlat",
    "fanMultiSiteConcave",
    "fanMultiSiteConvex",
    "fanMultiSiteDiagonalLeft",
    "fanMultiSiteDiagonalRight",
    "batteryRowByRow",
    "batteryColumnByColumn",
    "batteryRowByRowAlternating",
    "batteryColumnByColumnAlternating",
    "batterySpiralOutLeft",
    "batterySpiralOutRight",
    "batterySpiralInLeft",
    "batterySpiralInRight",
    "batteryRandom"
}

export type ImageStringNames = keyof typeof ImageMoniker;

const pngToBase64 = imageData as Record<ImageStringNames, string>;

const imageMap: number[] = [];
let spritesLoaded = false;

/**
 * Loads the custom sprites into the game, the first time it is called; later calls do nothing.
 * Called when a plugin window first opens, so a park that never shows one loads no images.
 */
export const loadCustomSprites = (): void => {
    if (spritesLoaded) {
        return;
    }
    spritesLoaded = true;
    // In ImageMoniker order, so customImageFor() can index by the enum value.
    const images: string[] = [];
    for (let i = 0; ImageMoniker[i] !== undefined; i++) {
        images.push(pngToBase64[ImageMoniker[i] as ImageStringNames]);
    }
    // allocate memory slots for each image
    const range = ui.imageManager.allocate(images.length);

    // populate the memory slots with the images
    if (range) {
        images.forEach((image, index) => {
            ui.imageManager.setPixelData(range.start + index, {
                type: "png",
                palette: "closest",
                data: image,
            });
            imageMap[index] = range.start + index;
        });
    }
};
/**
 * Put this function in for the value for the image in a widget, e.g.:
 *
 *{..., width: 19, height: 20, image: customImageFor("sBendLeft"), ... }
 */
 export const customImageFor = (image: ImageStringNames): number => {
    if (!spritesLoaded) {
        throw new Error(`Fireworks: image "${image}" asked for before loadCustomSprites()`);
    }
    return imageMap[ImageMoniker[image]];
};



export function sprite(id: number, colour?: Colour): string
{
    if (colour)
    {
        id |= (colour << 19) | (1 << 29);
    }

    return "{INLINE_SPRITE}{" + (id & 0xFF) + "}{" + ((id >> 8) & 0xFF) + "}{" + ((id >> 16) & 0xFF) + "}{" + ((id >> 24) & 0xFF) + "}";
}

let _colouredEffectSprites: number[][] = [];
let _effectDict: { [key: string]: number } = {"effectSphere": 0, "effectStar": 1, "effectRing": 2, "effectPalm": 3, "effectSprayBurst": 4, "effectShellOfShells": 5, 
    "effectMicroBurst": 6, "effectCrackle": 7, "effectFlyingFish": 8, "effectSprayMine": 9, "effectSprayFan": 10, "effectCometMine": 11, "effectCometFan": 12, "effectFountain": 13, 
    "effectWisp": 14, "effectDiabolo": 15, "effectPrecisionBurst": 16, "effectRomanCandle": 17, "effectBattery": 18, "effectRocket": 19, "effectUnknown": 20, "effectScreamer": 21};
export function GetColouredEffectSprite(name: ImageStringNames, colour: Colour): number
{
    const spriteId = _colouredEffectSprites[_effectDict[name]]?.[colour];
    if (spriteId !== undefined) {
        return spriteId;
    }
    let val = colourSprite(customImageFor(name), colour);
    _colouredEffectSprites[_effectDict[name]] = _colouredEffectSprites[_effectDict[name]] || [];
    _colouredEffectSprites[_effectDict[name]][colour] = val;
    return val;
}


export function colourSprite(spriteId: number, colour: Colour): number {
    let id = ui.imageManager.allocate(1);
    if (id != undefined) {
        ui.imageManager.draw(id.start.valueOf(), {width:16, height:16}, ctx =>
        {   
            ctx.colour = colour;
            ctx.image(spriteId, 0, 0);
        });
        return id.start.valueOf();
    }
    return 0;
}