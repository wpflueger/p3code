import { type DuoPanelId } from "./duoScene.ts";
import type { DeviceScreenSize } from "./stream.ts";

export interface DuoViewer {
  readonly setScreen: (screen: DeviceScreenSize | null) => void;
  readonly setHingePreview: (angle: number | null, pinch?: boolean) => void;
  readonly setInteractionActive: (active: boolean, mode?: "touch" | "orbit") => void;
  readonly rejectOrientation: () => void;
  readonly frameUpdated: (panel: DuoPanelId, primary?: HTMLCanvasElement) => void;
  readonly resize: (width: number, height: number, pixelRatio: number) => void;
  readonly screenPoint: (
    x: number,
    y: number,
    captured?: boolean,
  ) => { x: number; y: number } | null;
  readonly orbit: (x: number, y: number) => void;
  readonly beginHinge: (x: number, y: number) => boolean;
  readonly resetPose: () => void;
  readonly cancelInput: () => void;
  readonly dispose: () => void;
}
