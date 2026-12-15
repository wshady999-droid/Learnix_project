import { getAiEnv } from "@/lib/env";
import { createCohereAdapter } from "@/lib/ai/providers/cohere";
import { createGeminiAdapter } from "@/lib/ai/providers/gemini";
import { createGroqAdapter } from "@/lib/ai/providers/groq";
import { getGroqKeyPool } from "@/lib/ai/providers/groq-key-pool";
import { createJinaAdapter } from "@/lib/ai/providers/jina";
import { createOpenAiCompatibleAdapter } from "@/lib/ai/providers/openai-compatible";
import type { AiProviderAdapter, AiTaskType } from "@/lib/ai/providers/types";

export function getAvailableAdapters(): AiProviderAdapter[] {
  const groqPool = getGroqKeyPool();
  const groq = groqPool[0];
  const groqModel = process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b";

  return [
    ...(groq ? [createGroqAdapter(groq.key, groqModel)] : []),
    ...(process.env.GEMINI_API_KEY?.trim()
      ? [createGeminiAdapter(process.env.GEMINI_API_KEY.trim(), process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash")]
      : []),
    ...(process.env.OPENAI_API_KEY?.trim()
      ? [
          createOpenAiCompatibleAdapter({
            id: "openai",
            apiKey: process.env.OPENAI_API_KEY.trim(),
            baseUrl: "https://api.openai.com/v1",
            model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
          }),
        ]
      : []),
    ...(process.env.MISTRAL_API_KEY?.trim()
      ? [
          createOpenAiCompatibleAdapter({
            id: "mistral",
            apiKey: process.env.MISTRAL_API_KEY.trim(),
            baseUrl: "https://api.mistral.ai/v1",
            model: process.env.MISTRAL_MODEL?.trim() || "mistral-small-latest",
          }),
        ]
      : []),
    ...(process.env.OPENROUTER_API_KEY?.trim() && process.env.OPENROUTER_MODEL?.trim()
      ? [
          createOpenAiCompatibleAdapter({
            id: "openrouter",
            apiKey: process.env.OPENROUTER_API_KEY.trim(),
            baseUrl: "https://openrouter.ai/api/v1",
            model: process.env.OPENROUTER_MODEL?.trim() || "",
            headers: {
              "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
              "X-Title": "Learnix",
            },
            capabilities: { vision: true },
          }),
        ]
      : []),
    ...(process.env.COHERE_API_KEY?.trim()
      ? [createCohereAdapter(process.env.COHERE_API_KEY.trim(), process.env.COHERE_EMBEDDING_MODEL?.trim())]
      : []),
    ...(process.env.JINA_API_KEY?.trim()
      ? [createJinaAdapter(process.env.JINA_API_KEY.trim(), process.env.JINA_RERANKING_MODEL?.trim())]
      : []),
  ].filter((adapter) => adapter.isAvailable());
}

export function selectAdaptersForTask(taskType: AiTaskType): AiProviderAdapter[] {
  const adapters = getAvailableAdapters();
  const ai = getAiEnv();
  if (taskType === "embedding") {
    return adapters.filter((adapter) => adapter.capabilities.embeddings);
  }
  if (taskType === "reranking") {
    return adapters.filter((adapter) => adapter.capabilities.reranking);
  }

  const chat = adapters.filter((adapter) => adapter.capabilities.chat);
  if (taskType === "agent") {
    return chat.filter((adapter) => adapter.capabilities.agentToolCalling);
  }
  if (taskType === "reasoning") {
    return chat.filter((adapter) => adapter.capabilities.reasoning);
  }
  if (ai.AI_ALLOW_PAID_FALLBACK === false) {
    // Paid/eligibility status is not assumed. Keep Groq as the verified integration
    // until provider account pricing and free-tier eligibility are tested.
    return chat.filter((adapter) => adapter.id === "groq");
  }
  return chat;
}
