import { randomUUID } from "crypto";

import type { AiChatRequest, AiChatResponse, AiProviderAdapter, AiProviderError } from "./types";

interface GroqErrorBody {
  error?: { code?: string; type?: string; message?: string };
}

export function createGroqAdapter(apiKey: string, model: string): AiProviderAdapter {
  return {
    id: "groq",
    capabilities: {
      chat: true,
      agentToolCalling: true,
      reasoning: true,
      jsonMode: true,
      vision: true,
      embeddings: false,
      reranking: false,
      freeTierUnverified: true,
    },
    isAvailable() {
      return Boolean(apiKey.trim());
    },
    async chat(request: AiChatRequest): Promise<AiChatResponse | (AiProviderError & { ok: false })> {
      if (!apiKey.trim()) {
        return { ok: false, code: "PROVIDER_NOT_CONFIGURED", message: "Groq is not configured.", retryable: false };
      }

      const timeoutMs = request.timeoutMs ?? 60000;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const hasTools = Boolean(request.tools?.length);
        const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: request.messages,
            temperature: request.temperature ?? 0.2,
            ...(request.maxTokens ? { max_tokens: request.maxTokens } : {}),
            ...(hasTools ? { tools: request.tools, tool_choice: "auto" } : {}),
            ...(request.jsonMode && !hasTools ? { response_format: { type: "json_object" } } : {}),
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          let body: GroqErrorBody = {};
          try {
            body = (await res.json()) as GroqErrorBody;
          } catch {
            // Error metadata is intentionally normalized.
          }
          const code = body.error?.code || body.error?.type || `PROVIDER_HTTP_${res.status}`;
          return {
            ok: false,
            code: code.toLowerCase(),
            message:
              res.status === 429
                ? "Provider rate limit reached."
                : "The AI provider could not complete the request.",
            status: res.status,
            retryAfterMs: res.status === 429 ? 30000 : undefined,
            retryable: res.status === 429 || res.status >= 500,
          };
        }

        const json = (await res.json()) as {
          model?: string;
          usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
          choices?: Array<{ message?: AiChatResponse["message"] }>;
        };
        const message = json.choices?.[0]?.message;
        if (!message) {
          return { ok: false, code: "EMPTY_RESPONSE", message: "The provider returned no response.", retryable: true };
        }

        return {
          ok: true,
          text: typeof message.content === "string" ? message.content : null,
          message,
          provider: `groq:${json.model || model}`,
          model: json.model || model,
          usage: {
            inputTokens: json.usage?.prompt_tokens,
            outputTokens: json.usage?.completion_tokens,
            totalTokens: json.usage?.total_tokens,
          },
          requestId: randomUUID(),
        };
      } catch (error) {
        const timedOut = error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
        return {
          ok: false,
          code: timedOut ? "PROVIDER_TIMEOUT" : "PROVIDER_NETWORK_ERROR",
          message: timedOut ? "The AI request timed out." : "The AI provider is temporarily unavailable.",
          retryable: true,
        };
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}
