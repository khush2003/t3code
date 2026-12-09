import { describe, expect, it } from "vite-plus/test";

import { summarizeT3ToolCalls, type T3ToolSummaryCall } from "./t3ToolSummary.ts";

function completed(input: unknown, output?: unknown): T3ToolSummaryCall {
  return { input, output, outcome: "completed" };
}

describe("summarizeT3ToolCalls", () => {
  it("says what a bot did in the words its person uses", () => {
    expect(summarizeT3ToolCalls("bot-board", [completed({})]).label).toBe("Read the board");
    expect(
      summarizeT3ToolCalls("bot-tell", [
        completed({ bot: "rover", message: "a" }),
        completed({ bot: "rover", message: "b" }),
      ]).label,
    ).toBe("Asked rover");
    expect(
      summarizeT3ToolCalls("bot-tell", [completed({ bot: "rover" }), completed({ bot: "scout" })])
        .label,
    ).toBe("Asked 2 other bots");
    // Saving one item twice is one item.
    expect(
      summarizeT3ToolCalls("bot-item-save", [
        completed({ title: "Posters" }, { id: "item:1" }),
        completed({ id: "item:1", nextStep: "wait" }, { id: "item:1" }),
        completed({ title: "Video" }, { id: "item:2" }),
      ]).label,
    ).toBe("Saved 2 work items");
    expect(
      summarizeT3ToolCalls("bot-file-give", [{ input: {}, output: undefined, outcome: "failed" }])
        .label,
    ).toBe("Tried to hand over 1 file");
  });

  it("excludes failed and unfinished sends even if the provider reports completed", () => {
    const calls: T3ToolSummaryCall[] = [
      completed({ threadId: "success" }, { messageId: "ok", threadId: "success" }),
      completed(
        { threadId: "failed" },
        { isError: true, structuredContent: { threadId: "failed" } },
      ),
      completed({ threadId: "failed" }, [
        { type: "text", text: JSON.stringify({ _tag: "OrchestratorMcpFailure" }) },
      ]),
      { input: { threadId: "cancelled" }, output: undefined, outcome: "unfinished" },
    ];
    expect(summarizeT3ToolCalls("thread-send", calls)).toEqual({
      label: "Sent 1 message to 1 thread",
      failedCount: 2,
    });
    expect(summarizeT3ToolCalls("thread-send", [calls[1]!])).toEqual({
      label: "Tried to send 1 message to 1 thread",
      failedCount: 1,
    });
  });

  it("does not confuse a child's failure or wait timeout with failure of the orchestration call", () => {
    const failedChild = { taskId: "task-1", status: "failed", summary: "command not found" };
    expect(
      summarizeT3ToolCalls("delegate", [completed({}, failedChild), completed({}, failedChild)]),
    ).toEqual({
      label: "Delegated 1 task",
      failedCount: 0,
    });
    expect(
      summarizeT3ToolCalls(
        "task-status",
        Array.from({ length: 4 }, () => completed({ taskId: "task-1" }, failedChild)),
      ).label,
    ).toBe("Checked task status 4 times");
    expect(
      summarizeT3ToolCalls("thread-wait", [
        completed({ threadId: "thread-1" }, { threadId: "thread-1", timedOut: true }),
      ]),
    ).toEqual({
      label: "Waited on 1 thread",
      failedCount: 0,
    });
  });
});
