import type { AssistantCitation } from "@p3tools/contracts/assistantCitations";
import { MessageId } from "@p3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@p3tools/contracts/environment";

export function htmlRenderCitation(
  thread: ScopedThreadRef,
  itemId: string,
  text: string,
): AssistantCitation {
  return {
    version: 1,
    environmentId: thread.environmentId,
    threadId: thread.threadId,
    messageId: MessageId.make(itemId),
    text,
    start: 0,
    end: text.length,
    prefix: "",
    suffix: "",
  };
}
