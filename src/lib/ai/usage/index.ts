export interface AiUsageRecord {
  requestId: string;
  provider: string;
  model: string;
  taskType: "chat" | "agent" | "reasoning" | "rag" | "embedding" | "reranking" | "document";
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  latencyMs: number;
  status: "success" | "error" | "rate_limited";
  errorCode?: string;
}

export function createUsageRecord(
  record: Omit<AiUsageRecord, "latencyMs"> & { startedAt: number },
): AiUsageRecord {
  return {
    ...record,
    latencyMs: Math.max(0, Date.now() - record.startedAt),
  };
}
