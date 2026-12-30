import { Quaternion, Vector3 } from "three";
import type { DeviceScreenSize } from "./stream.ts";

export type DuoRestFace = "cover" | "inside" | "left" | "right";
export type DuoRestFrame = { face: DuoRestFace; normal: Vector3; up: Vector3; center: Vector3 };
export type DuoViewSnap = {
  rotation: Quaternion;
  face: DuoRestFace;
  orientation: DeviceScreenSize["orientation"];
  center: Vector3;
  yawLimit: number;
};
