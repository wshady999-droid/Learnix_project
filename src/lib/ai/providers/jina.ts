import type { AiProviderAdapter, AiProviderError } from "./types";

export function createJinaAdapter(
  apiKey: string,
  rerankModel = "jina-reranker-v2-base-multilingual",
): AiProviderAdapter {
  return {
    id: "jina",
    capabilities: {
      chat: false,
      agentToolCalling: false,
      reasoning: false,
      jsonMode: false,
      vision: false,
      embeddings: false,
      reranking: true,
      freeTierUnverified: true,
    },
    isAvailable() {
      return Boolean(apiKey.trim());
    },
    async chat() {
      return {
        ok: false,
        code: "TASK_NOT_SUPPORTED",
        message: "Jina chat is not enabled by this adapter.",
        retryable: false,
      } as AiProviderError & { ok: false };
    },
    async rerank(query, documents, topK) {
      if (!apiKey.trim()) {
        return { ok: false, code: "PROVIDER_NOT_CONFIGURED", message: "Jina is not configured.", retryable: false };
      }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 60000);
      try {
        const res = await fetch("https://api.jina.ai/v1/rerank", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({ model: rerankModel, query, documents, top_n: topK }),
          signal: controller.signal,
        });
        if (!res.ok) {
          return {
            ok: false,
            code: `PROVIDER_HTTP_${res.status}`,
            message: "Jina reranking could not be completed.",
            status: res.status,
            retryable: res.status === 429 || res.status >= 500,
          };
        }
        const json = (await res.json()) as { results?: Array<{ index: number; relevance_score: number }> };
        const scores = (json.results ?? []).map((result) => ({
          index: result.index,
          score: result.relevance_score,
        }));
        return { ok: true, scores, model: rerankModel };
      } catch (error) {
        const timedOut = error instanceof Error && error.name === "AbortError";
        return {
          ok: false,
          code: timedOut ? "PROVIDER_TIMEOUT" : "PROVIDER_NETWORK_ERROR",
          message: timedOut ? "Reranking request timed out." : "Reranking provider is unavailable.",
          retryable: true,
        };
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}
