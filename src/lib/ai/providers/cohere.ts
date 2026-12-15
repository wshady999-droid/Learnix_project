import type { AiProviderAdapter, AiProviderError } from "./types";

export function createCohereAdapter(apiKey: string, model = "embed-multilingual-v3.0"): AiProviderAdapter {
  return {
    id: "cohere",
    capabilities: {
      chat: true,
      agentToolCalling: false,
      reasoning: false,
      jsonMode: false,
      vision: false,
      embeddings: true,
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
        message: "Cohere chat is not enabled by this adapter.",
        retryable: false,
      } as AiProviderError & { ok: false };
    },
    async embed(texts, task) {
      if (!apiKey.trim()) {
        return { ok: false, code: "PROVIDER_NOT_CONFIGURED", message: "Cohere is not configured.", retryable: false };
      }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 60000);
      try {
        const res = await fetch("https://api.cohere.com/v2/embed", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model,
            texts,
            input_type: task === "query" ? "search_query" : "search_document",
            embedding_types: ["float"],
          }),
          signal: controller.signal,
        });
        if (!res.ok) {
          return {
            ok: false,
            code: `PROVIDER_HTTP_${res.status}`,
            message: "Cohere embeddings could not be generated.",
            status: res.status,
            retryable: res.status === 429 || res.status >= 500,
          };
        }
        const json = (await res.json()) as { embeddings?: { float?: number[][] }; meta?: { billed_units?: unknown } };
        const embeddings = json.embeddings?.float;
        if (!embeddings || embeddings.length !== texts.length) {
          return { ok: false, code: "EMPTY_RESPONSE", message: "Cohere returned no embeddings.", retryable: true };
        }
        return { ok: true, embeddings, model };
      } catch (error) {
        const timedOut = error instanceof Error && error.name === "AbortError";
        return {
          ok: false,
          code: timedOut ? "PROVIDER_TIMEOUT" : "PROVIDER_NETWORK_ERROR",
          message: timedOut ? "Embedding request timed out." : "Embeddings provider is unavailable.",
          retryable: true,
        };
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}
