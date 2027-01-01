import { describe, expect, it } from "vite-plus/test";

import {
  P3_MCP_TOOL_NAMES,
  resolveP3McpSummaryAction,
  resolveP3McpToolPresentation,
} from "./p3McpToolPresentation.ts";

describe("resolveP3McpToolPresentation", () => {
  it("recognizes every P3 tool across provider prefixes and completion suffixes", () => {
    for (const tool of P3_MCP_TOOL_NAMES) {
      const presentation = resolveP3McpToolPresentation(tool);
      for (const prefix of [
        "mcp__p3-code__",
        "mcp__p3_code__",
        "mcp__p3code__",
        "P3-code.",
        "p3code.",
        "p3-code-direct.",
        "mcp__p3_code_direct__",
        "p3_code/",
        "p3code:",
        "mcp_p3-code_",
        "P3 Code ",
        "p3-code · ",
      ]) {
        expect(resolveP3McpToolPresentation(`${prefix}${tool} completed`), tool).toEqual(
          presentation,
        );
      }
      expect(resolveP3McpToolPresentation(`mcp__another-server__${tool}`), tool).toBeNull();
    }
  });
});

describe("resolveP3McpSummaryAction", () => {
  it("summarizes an action tool by the action each call ran", () => {
    expect(resolveP3McpSummaryAction("mcp__p3-code__p3_queue", { action: "list" })).toBe(
      "queue-list",
    );
    expect(resolveP3McpSummaryAction("p3_queue", { action: "edit" })).toBe("queue-edit");
    expect(resolveP3McpSummaryAction("p3_thread_transfer", { action: "status" })).toBe(
      "thread-transfers",
    );
    expect(resolveP3McpSummaryAction("p3_thread_configure", {})).toBe("thread-configuration");
    expect(
      resolveP3McpSummaryAction("p3_thread_configure", {
        toolName: "p3_thread_configure",
        args: { modelSelection: { provider: "codex", model: "gpt-5" } },
      }),
    ).toBe("thread-configure");
    expect(resolveP3McpSummaryAction("schedule_task", { scheduledTaskId: "task-1" })).toBe(
      "schedule-update",
    );
    expect(resolveP3McpSummaryAction("delegate_task", { task: "x" })).toBe("delegate");
  });
});
