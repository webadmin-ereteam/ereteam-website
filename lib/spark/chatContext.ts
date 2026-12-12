import type { SparkChatContextItem, SparkChatExecutionResult } from "./chat";

export const sparkContextLimits = {
  history: 5, question: 1500, title: 100, metric: 100, breakdown: 500, text: 800, objectLabel: 30,
} as const;

export type SparkChatHistoryItem = { question: string; result?: SparkChatExecutionResult; error?: string };

export function compactContext(history: SparkChatHistoryItem[]): SparkChatContextItem[] {
  const limits = sparkContextLimits;
  const completed = history.filter((item): item is Required<Pick<SparkChatHistoryItem, "question" | "result">> => !!item.result);
  return completed.slice(-limits.history).map(({ question, result }) => {
    const title = result.title.slice(0, limits.title);
    const previous = { question: question.slice(0, limits.question) };
    if (result.kind === "text") {
      const value = result.source === "dashboard_snapshot" ? title : result.text.slice(0, limits.text);
      return { ...previous, result: { kind: "text", title, value, recordCount: 0 } };
    }
    const queryContext = result.queryContext;
    if (result.kind === "records") {
      const objectLabel = result.objectLabel.slice(0, limits.objectLabel);
      return { ...previous, result: { kind: "records", title, recordCount: result.totalRecords, objectLabel, queryContext } };
    }
    // Preserve the query and its scope, never replay customer groups or their amounts.
    const value = result.kind === "metric"
      ? result.formattedValue.slice(0, limits.metric)
      : result.groupLabel.slice(0, limits.breakdown);
    return { ...previous, result: { kind: result.kind, title, value, recordCount: result.recordCount, queryContext } };
  });
}
