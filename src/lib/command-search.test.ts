import { describe, expect, it } from "vite-plus/test";
import { matchesCommandQuery, queryTokens } from "./command-search";

const toolApprovalQueue = {
  label: "Tool Approval Queue",
  description: "Triage pending tool calls by risk.",
  keywords: ["Tools & Approvals", "agentic"],
};
const inboxCleanup = {
  label: "Inbox Cleanup",
  description: "Which newsletters to drop.",
  keywords: ["Scenario-specific", "chart"],
};
const actionButton = {
  label: "Action Button",
  description: "Primary, secondary, quiet and danger buttons.",
  keywords: ["Foundations", "Reusable"],
};

describe("matchesCommandQuery", () => {
  it("matches multi-word queries when words are not adjacent", () => {
    expect(matchesCommandQuery(toolApprovalQueue, "tool queue")).toBe(true);
    expect(matchesCommandQuery(toolApprovalQueue, "TOOL Queue")).toBe(true);
    expect(matchesCommandQuery(toolApprovalQueue, "queue risk")).toBe(true);
  });

  it("matches keywords and descriptions, not substrings of other items", () => {
    expect(matchesCommandQuery(inboxCleanup, "scenario-specific")).toBe(true);
    expect(matchesCommandQuery(actionButton, "scenario-specific")).toBe(false);
  });

  it("requires every token and rejects nonsense", () => {
    expect(matchesCommandQuery(toolApprovalQueue, "tool zzzz")).toBe(false);
    expect(matchesCommandQuery(toolApprovalQueue, "zzzz-no-such-component")).toBe(false);
  });

  it("matches everything for an empty query", () => {
    expect(matchesCommandQuery(actionButton, "")).toBe(true);
    expect(matchesCommandQuery(actionButton, "   ")).toBe(true);
  });
});

describe("queryTokens", () => {
  it("splits on whitespace and lowercases", () => {
    expect(queryTokens("  Tool   QUEUE ")).toEqual(["tool", "queue"]);
    expect(queryTokens("")).toEqual([]);
  });
});
