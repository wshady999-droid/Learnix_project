import { randomUUID } from "crypto";

import type { AiChatRequest, AiChatResponse, AiProviderAdapter, AiProviderError } from "./types";

export interface OpenAiCompatibleConfig {
  id: "openai" | "mistral" | "openrouter";
  apiKey: string;
  baseUrl: string;
  model: string;
  headers?: Record<string, string>;
  capabilities?: Partial<AiProviderAdapter["capabilities"]>;
}

export function createOpenAiCompatibleAdapter(config: OpenAiCompatibleConfig): AiProviderAdapter {
  return {
    id: config.id,
    capabilities: {
      chat: true,
      agentToolCalling: true,
      reasoning: true,
      jsonMode: true,
      vision: false,
      embeddings: config.id === "openai" || config.id === "mistral",
      reranking: false,
      freeTierUnverified: true,
      ...config.capabilities,
    },
    isAvailable() {
      return Boolean(config.apiKey.trim());
    },
    async chat(request: AiChatRequest): Promise<AiChatResponse | (AiProviderError & { ok: false })> {
      if (!config.apiKey.trim()) {
        return { ok: false, code: "PROVIDER_NOT_CONFIGURED", message: "Provider is not configured.", retryable: false };
      }

      const timeoutMs = request.timeoutMs ?? 60000;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const hasTools = Boolean(request.tools?.length);
        const res = await fetch(`${config.baseUrl.replace(/\/$/, "")}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${config.apiKey}`,
            ...config.headers,
          },
          body: JSON.stringify({
            model: config.model,
            messages: request.messages,
            temperature: request.temperature ?? 0.2,
            ...(request.maxTokens ? { max_tokens: request.maxTokens } : {}),
            ...(hasTools ? { tools: request.tools, tool_choice: "auto" } : {}),
            ...(request.jsonMode && !hasTools ? { response_format: { type: "json_object" } } : {}),
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          let providerCode = `PROVIDER_HTTP_${res.status}`;
          try {
            const body = (await res.json()) as { error?: { code?: string; type?: string; message?: string } };
            providerCode = body.error?.code || body.error?.type || providerCode;
          } catch {
            // Normalize provider errors without exposing raw bodies.
          }
          return {
            ok: false,
            code: providerCode.toLowerCase(),
            message: "The AI provider could not complete the request.",
            status: res.status,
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
          provider: `${config.id}:${json.model || config.model}`,
          model: json.model || config.model,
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
