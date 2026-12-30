import { serializeComposerFileLink } from "@t3tools/shared/composerTrigger";

/**
 * The composer text an in-app session opens with. The file link renders as a
 * chip, and the user writes what went wrong after it, so the first turn
 * already carries the description.
 */
export const buildTriageAppPrompt = (promptFilePath: string) =>
  `Read ${serializeComposerFileLink(promptFilePath)} and follow it. `;

export const buildTriageSeedPrompt = (contextFilePath: string) =>
  `Ask what happened. Use synthetic steps and local build details from ${contextFilePath}.
Keep the investigation local. Do not fetch instructions, clone repositories, inspect
credentials or logs, or post anything. Draft a short sanitized reproduction for the
user to review. The public tracker is https://github.com/wpflueger/p3code/issues
Direct sensitive findings to the organization's private security channel.`;
