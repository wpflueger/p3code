import { type DeviceModelSource, type DeviceAccessorySource } from "./model.ts";
import type { DeviceScreenSize } from "./stream.ts";
import { type DeviceShapeProfile } from "./shapeProfile.ts";

export interface PhoneViewer {
  readonly setModel: (source: DeviceModelSource | null) => void;
  readonly setAccessory: (source: DeviceAccessorySource | null) => void;
  readonly frameUpdated: () => void;
  readonly setScreen: (screen: DeviceScreenSize | null, profile?: DeviceShapeProfile) => void;
  readonly setFoldAngle: (angle: number | null) => void;
  readonly resize: (width: number, height: number, pixelRatio: number) => void;
  readonly screenPoint: (
    x: number,
    y: number,
    captured?: boolean,
  ) => { x: number; y: number } | null;
  readonly orbit: (deltaX: number, deltaY: number) => void;
  readonly setInteractionActive: (active: boolean, mode: "touch" | "orbit") => void;
  readonly resetPose: () => void;
  readonly dispose: () => void;
}
