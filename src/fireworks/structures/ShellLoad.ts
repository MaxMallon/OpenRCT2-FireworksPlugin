import { Load } from "./Load";
import { PersistentDataObject } from "./PersistentDataObject";
import type { EntityOrientation } from "../helpers";
import { readName } from "../naming";

export class ShellLoad extends PersistentDataObject {
    readonly className: string = "ShellLoad";
    public static readonly explodeAtEnd = -1;

    constructor(
        public loadName: string,
        public timeTillExplode: number = ShellLoad.explodeAtEnd, //Time since launch of shot.
        public particle: CrashedVehicleParticle | undefined = undefined,
        public runtimeLoad?: Load, // Not persisted; used by the player for anonymous/inline loads
        public loadAzimuth: number = 0, // Not persisted; carries the firing shell's (already-rolled) load orientation until explosion
        public loadTilt: number = 0, // Not persisted; carries the firing shell's (already-rolled) load orientation until explosion
        public siteOrientation?: EntityOrientation
    ) {
        super();
    }

    override toParkData(): any {
        return {
            ...super.toParkData(),
            particle: undefined,
            runtimeLoad: undefined,
            loadAzimuth: undefined,
            loadTilt: undefined,
            siteOrientation: undefined
        };
    }

    static fromParkData(shellLoad: any): ShellLoad {
        return new ShellLoad(readName(shellLoad?.loadName), shellLoad?.timeTillExplode ?? ShellLoad.explodeAtEnd);
    }

}