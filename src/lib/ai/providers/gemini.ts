import { randomUUID } from "crypto";

import type { AiChatRequest, AiChatResponse, AiProviderAdapter, AiProviderError } from "./types";

export function createGeminiAdapter(apiKey: string, model = "gemini-2.5-flash"): AiProviderAdapter {
  return {
    id: "gemini",
    capabilities: {
      chat: true,
      agentToolCalling: true,
      reasoning: true,
      jsonMode: true,
      vision: true,
      embeddings: true,
      reranking: false,
      freeTierUnverified: true,
    },
    isAvailable() {
      return Boolean(apiKey.trim());
    },
    async chat(request: AiChatRequest): Promise<AiChatResponse | (AiProviderError & { ok: false })> {
      if (!apiKey.trim()) {
        return { ok: false, code: "PROVIDER_NOT_CONFIGURED", message: "Gemini is not configured.", retryable: false };
      }

      const system = request.messages.find((message) => message.role === "system")?.content ?? "";
      const contents = request.messages
        .filter((message) => message.role !== "system")
        .map((message) => ({
          role: message.role === "assistant" ? "model" : "user",
          parts: [{ text: message.content ?? "" }],
        }));

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), request.timeoutMs ?? 60000);
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
            body: JSON.stringify({
              ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
              contents,
              generationConfig: {
                temperature: request.temperature ?? 0.2,
                ...(request.maxTokens ? { maxOutputTokens: request.maxTokens } : {}),
                ...(request.jsonMode ? { responseMimeType: "application/json" } : {}),
              },
              ...(request.tools?.length
                ? {
                    tools: [
                      {
                        functionDeclarations: request.tools.map((tool) => {
                          const fn = tool.function as
                            | { name?: string; description?: string; parameters?: unknown }
                            | undefined;
                          return fn
                            ? { name: fn.name, description: fn.description, parameters: fn.parameters }
                            : undefined;
                        }).filter(Boolean),
                      },
                    ],
                  }
                : {}),
            }),
            signal: controller.signal,
          },
        );

        if (!res.ok) {
          let code = `PROVIDER_HTTP_${res.status}`;
          try {
            const body = (await res.json()) as { error?: { status?: string; code?: number } };
            code = body.error?.status || code;
          } catch {
            // Normalize provider errors.
          }
          return {
            ok: false,
            code: code.toLowerCase(),
            message: "The AI provider could not complete the request.",
            status: res.status,
            retryable: res.status === 429 || res.status >= 500,
          };
        }

        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number };
        };
        const text = json.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? null;
        return {
          ok: true,
          text,
          message: text ? { role: "assistant", content: text } : undefined,
          provider: `gemini:${model}`,
          model,
          usage: {
            inputTokens: json.usageMetadata?.promptTokenCount,
            outputTokens: json.usageMetadata?.candidatesTokenCount,
            totalTokens: json.usageMetadata?.totalTokenCount,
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
