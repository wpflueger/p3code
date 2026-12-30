import { useStableCallback } from "../hooks/useStableCallback";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { AttachmentAddition } from "@t3tools/client-runtime/state/attachments";
import { type VoiceInputTarget } from "./voiceInputSession";

type DraftInput = {
  readonly text: string;
  readonly selection: { readonly start: number; readonly end: number };
};
export type VoiceInputPersistentDraft = {
  readonly readStoredText: () => string | null;
  readonly commitStoredText: (text: string) => void;
  readonly attachStoredAudio?:
    | ((wav: Uint8Array<ArrayBuffer>, addition: AttachmentAddition) => void)
    | undefined;
  readonly open: () => void;
};
type HookInput = {
  /** Model support gates starting a recording. The same draft can still finish it after a switch. */
  readonly acceptsAudio?: boolean;
  readonly attachAudio?:
    | ((wav: Uint8Array<ArrayBuffer>, addition: AttachmentAddition) => Promise<void>)
    | undefined;
  /** The draft's own environment. Optional transcript cleanup runs there, never on the audio destination. */
  readonly environmentId: EnvironmentId;
  /** The draft's project: its vocabulary on that environment and its name become recognition hints. */
  readonly projectId?: ProjectId | null | undefined;
  readonly projectName?: string | null | undefined;
  readonly ownerKey: string;
  readonly disabled?: boolean | undefined;
  /**
   * Until a destination is chosen, voice input is offered and its first gesture opens Voice
   * settings. False hides it instead, for editors whose draft would not survive the navigation.
   */
  readonly offerSetup?: boolean | undefined;
  /** The editor shows a first-use model download beside its mic, so setup skips the dialog. */
  readonly inlineSetup?: boolean | undefined;
  /** False for editors that do not show live text, sparing them its updates and the stream's partial text. */
  readonly readsActivity?: boolean | undefined;
  readonly allowDraftEdits?: boolean;
  /** True for editors that draw the microphone level from this hook; each level re-renders them. */
  readonly readsLevel?: boolean | undefined;
  /** False keeps the transcript off the cleanup provider even when cleanup is on; the model test uses it. */
  readonly cleanup?: boolean | undefined;
  readonly waitForDraft?: VoiceInputTarget["waitForDraft"];
  readonly waitForSubmission?: VoiceInputTarget["waitForSubmission"];
  readonly readDraft: () => DraftInput;
  readonly commitDraft: (
    text: string,
    selection: { readonly start: number; readonly end: number },
  ) => void;
  /** Names the draft in the indicator shown while a recording's editor is off screen. */
  readonly label?: string | null | undefined;
  /** False while the editor stays mounted out of sight, so the indicator still shows. */
  readonly presented?: boolean | undefined;
  /**
   * A draft that is stored outside its editor keeps recording when the editor shows another
   * owner or unmounts; the transcript lands in the stored draft instead.
   */
  readonly persistentDraft?: VoiceInputPersistentDraft | undefined;
};

// Keep ordinary editor submissions synchronous. There is no microphone or transcription destination.
export function useEnvironmentSpeechInput(input: HookInput) {
  const submitAfterDictation = useStableCallback((submit: (text: string) => void) => {
    if (!input.disabled) submit(input.readDraft().text);
  });
  return {
    submitAfterDictation,
    blocksSubmission: false,
    preparing: false,
    freezesEditor: false,
    busyElsewhere: false,
    setup: { open: false },
    state: { phase: "idle" },
    cancel: () => {},
  };
}
