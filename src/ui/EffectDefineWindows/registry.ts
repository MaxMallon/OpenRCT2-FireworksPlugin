import { ShellOfShellsEffect } from "../../fireworks/structures/effects/burstEffects/shellOfShellsEffect";
import { PalmEffect, SprayBurstEffect } from "../../fireworks/structures/effects/burstEffects/palmEffect";
import { CometEffect } from "../../fireworks/structures/effects/burstEffects/cometEffect";
import { CometFanEffect } from "../../fireworks/structures/effects/burstEffects/cometFanEffect";
import { CrackleEffect } from "../../fireworks/structures/effects/EmitterEffects/crackleEffect";
import { FountainEffect } from "../../fireworks/structures/effects/EmitterEffects/fountainEffect";
import { RomanCandleEffect } from "../../fireworks/structures/effects/EmitterEffects/romanCandleEffect";
import { MicroBurstEffect } from "../../fireworks/structures/effects/burstEffects/microBurstEffect";
import { PictEffect } from "../../fireworks/structures/effects/burstEffects/pictEffect";
import { RingEffect } from "../../fireworks/structures/effects/burstEffects/ringEffect";
import { FlyingFishEffect } from "../../fireworks/structures/effects/burstEffects/flyingFishEffect";
import { TourbillionRisingWispEffect } from "../../fireworks/structures/effects/EmitterEffects/tourbillionRisingWispEffect";
import { SphereEffect } from "../../fireworks/structures/effects/burstEffects/sphereEffect";
import { DiaboloEffect } from "../../fireworks/structures/effects/burstEffects/diaboloEffect";
import { PrecisionBurstEffect } from "../../fireworks/structures/effects/burstEffects/precisionBurstEffect";
import { SprayEffectFromGround } from "../../fireworks/structures/effects/burstEffects/sprayEffect";
import { SprayFanEffect } from "../../fireworks/structures/effects/burstEffects/sprayFanEffect";
import { StarEffect } from "../../fireworks/structures/effects/burstEffects/starEffect";
import { openShellOfShellsEffectWindow as openShellOfShellsEffectWindow } from "./shellOfShellsWindow";
import { openPalmEffectWindow } from "./palmEffectWindow";
import { openCometEffectWindow } from "./cometEffectWindow";
import { openCometFanEffectWindow } from "./cometFanEffectWindow";
import { openBatteryEffectWindow } from "./batteryEffectWindow";
import { BatteryEffect } from "../../fireworks/structures/effects/sequenceEffects/batteryEffect";
import { openFlyingFishEffectWindow } from "./flyingFishEffectWindow";
import { openRocketEffectWindow, PayloadEditors } from "./rocketEffectWindow";
import { openScreamerEffectWindow } from "./screamerEffectWindow";
import { RocketEffect } from "../../fireworks/structures/effects/EmitterEffects/rocketEffect";
import { ScreamerEffect } from "../../fireworks/structures/effects/EmitterEffects/screamerEffect";
import { openTourbillionRisingWispEffectWindow } from "./tourbillionRisingWispEffectWindow";
import { openCrackleEffectWindow } from "./crackleEffectWindow";
import { openFountainEffectWindow } from "./fountainEffectWindow";
import { openRomanCandleEffectWindow } from "./romanCandleEffectWindow";
import { openMicroBurstEffectWindow } from "./microBurstEffectWindow";
import { openPictEffectWindow } from "./pictEffectWindow";
import { openRingEffectWindow } from "./ringEffectWindow";
import { openSphereEffectWindow } from "./sphereEffectWindow";
import { openDiaboloEffectWindow } from "./diaboloEffectWindow";
import { openPrecisionBurstEffectWindow } from "./precisionBurstEffectWindow";
import { openSprayEffectWindow } from "./sprayEffectWindow";
import { openSprayFanEffectWindow } from "./sprayFanEffectWindow";
import { openStarEffectWindow } from "./starEffectWindow";
import { openSprayBurstEffectWindow } from "./sprayBurstEffectWindow";
import { EffectType, Effect } from "../../fireworks/structures/Effect";
import { isPopupOpen } from "../popupWindows";
import { EFFECT_WINDOW_GROUP, EffectSizeLimit } from "./effectWindowTemplate";

function effectWindowAlreadyOpen(): boolean
{
	return isPopupOpen(EFFECT_WINDOW_GROUP);
}

export function openEffectEditorWindowForType(effectType: EffectType, onSave: (effect: Effect) => void, onClose?: () => void, sizeLimit: EffectSizeLimit = EffectSizeLimit.None): void
{
	if (effectWindowAlreadyOpen())
	{
		onClose?.();
		return;
	}
	switch (effectType)
	{
		case EffectType.ShellOfShells:
			openShellOfShellsEffectWindow(undefined, onSave, onClose);
			return;
		case EffectType.Palm:
			openPalmEffectWindow(undefined, onSave, false, onClose, sizeLimit);
			return;
		case EffectType.SprayBurst:
			openSprayBurstEffectWindow(undefined, onSave, false, onClose, sizeLimit);
			return;
		case EffectType.FlyingFish:
			openFlyingFishEffectWindow(undefined, onSave, false, onClose, sizeLimit);
			return;
		case EffectType.Rocket:
			openRocketEffectWindow(undefined, onSave, false, onClose, payloadEditors);
			return;
		case EffectType.Screamer:
			openScreamerEffectWindow(undefined, onSave, false, onClose);
			return;
		case EffectType.TourbillionRisingWisp:
			openTourbillionRisingWispEffectWindow(undefined, onSave, onClose);
			return;
		case EffectType.Comet:
			openCometEffectWindow(undefined, onSave, false, onClose);
			return;
		case EffectType.CometFan:
			openCometFanEffectWindow(undefined, onSave, false, onClose);
			return;
		case EffectType.Battery:
			openBatteryEffectWindow(undefined, onSave, false, onClose);
			return;
		case EffectType.Crackle:
			openCrackleEffectWindow(undefined, onSave, onClose, sizeLimit);
			return;
		case EffectType.Fountain:
			openFountainEffectWindow(undefined, onSave, onClose);
			return;
		case EffectType.RomanCandle:
			openRomanCandleEffectWindow(undefined, onSave, onClose);
			return;
		case EffectType.MicroBurst:
			openMicroBurstEffectWindow(undefined, onSave, onClose);
			return;
		case EffectType.Pict:
			openPictEffectWindow(undefined, onSave, onClose);
			return;
		case EffectType.Ring:
			openRingEffectWindow(undefined, onSave, false, onClose, sizeLimit);
			return;
		case EffectType.Sphere:
			openSphereEffectWindow(undefined, onSave, false, onClose, sizeLimit);
			return;
		case EffectType.Diabolo:
			openDiaboloEffectWindow(undefined, onSave, false, onClose, sizeLimit);
			return;
		case EffectType.PrecisionBurst:
			openPrecisionBurstEffectWindow(undefined, onSave, false, onClose);
			return;
		case EffectType.Spray:
			openSprayEffectWindow(undefined, onSave, onClose);
			return;
		case EffectType.SprayFan:
			openSprayFanEffectWindow(undefined, onSave, false, onClose);
			return;
		case EffectType.Star:
			openStarEffectWindow(undefined, onSave, false, onClose, sizeLimit);
			return;
		default:
			return;
	}
}

export function openEffectEditorWindowForEffect(effect: Effect, onSave: (effect: Effect) => void, onClose?: () => void, sizeLimit: EffectSizeLimit = EffectSizeLimit.None): void
{
	if (effectWindowAlreadyOpen())
	{
		onClose?.();
		return;
	}
	switch (effect.type)
	{
		case EffectType.ShellOfShells:
			openShellOfShellsEffectWindow(effect as ShellOfShellsEffect, onSave, onClose);
			return;
		case EffectType.Palm:
			openPalmEffectWindow(effect as PalmEffect, onSave, true, onClose, sizeLimit);
			return;		
		case EffectType.SprayBurst:
			openSprayBurstEffectWindow(effect as SprayBurstEffect, onSave, true, onClose, sizeLimit);
			return;
		case EffectType.Rocket:
			openRocketEffectWindow(effect as RocketEffect, onSave, true, onClose, payloadEditors);
			return;
		case EffectType.Screamer:
			openScreamerEffectWindow(effect as ScreamerEffect, onSave, true, onClose);
			return;
		case EffectType.TourbillionRisingWisp:
			openTourbillionRisingWispEffectWindow(effect as TourbillionRisingWispEffect, onSave, onClose);
			return;
		case EffectType.FlyingFish:
			openFlyingFishEffectWindow(effect as FlyingFishEffect, onSave, true, onClose, sizeLimit);
			return;
		case EffectType.Comet:
			openCometEffectWindow(effect as CometEffect, onSave, true, onClose);
			return;
		case EffectType.CometFan:
			openCometFanEffectWindow(effect as CometFanEffect, onSave, true, onClose);
			return;
		case EffectType.Battery:
			openBatteryEffectWindow(effect as BatteryEffect, onSave, true, onClose);
			return;
		case EffectType.Crackle:
			openCrackleEffectWindow(effect as CrackleEffect, onSave, onClose, sizeLimit);
			return;
		case EffectType.Fountain:
			openFountainEffectWindow(effect as FountainEffect, onSave, onClose);
			return;
		case EffectType.RomanCandle:
			openRomanCandleEffectWindow(effect as RomanCandleEffect, onSave, onClose);
			return;
		case EffectType.MicroBurst:
			openMicroBurstEffectWindow(effect as MicroBurstEffect, onSave, onClose);
			return;
		case EffectType.Pict:
			openPictEffectWindow(effect as PictEffect, onSave, onClose);
			return;
		case EffectType.Ring:
			openRingEffectWindow(effect as RingEffect, onSave, true, onClose, sizeLimit);
			return;
		case EffectType.Sphere:
			openSphereEffectWindow(effect as SphereEffect, onSave, true, onClose, sizeLimit);
			return;
		case EffectType.Diabolo:
			openDiaboloEffectWindow(effect as DiaboloEffect, onSave, true, onClose, sizeLimit);
			return;
		case EffectType.PrecisionBurst:
			openPrecisionBurstEffectWindow(effect as PrecisionBurstEffect, onSave, true, onClose);
			return;
		case EffectType.Spray:
			openSprayEffectWindow(effect as SprayEffectFromGround, onSave, onClose);
			return;
		case EffectType.SprayFan:
			openSprayFanEffectWindow(effect as SprayFanEffect, onSave, true, onClose);
			return;
		case EffectType.Star:
			openStarEffectWindow(effect as StarEffect, onSave, true, onClose, sizeLimit);
			return;
		default:
			return;
	}
}

/** The payload editors of the rocket window: the editor windows of this registry. */
const payloadEditors: PayloadEditors = { forEffect: openEffectEditorWindowForEffect, forType: openEffectEditorWindowForType };
