export type AiTaskType =
  | "chat"
  | "agent"
  | "reasoning"
  | "rag"
  | "embedding"
  | "reranking"
  | "document";

export interface AiUsage {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

export interface AiProviderError {
  code: string;
  message: string;
  status?: number;
  retryAfterMs?: number;
  retryable: boolean;
}

export interface AiChatRequest {
  messages: Array<{
    role: "system" | "user" | "assistant" | "tool";
    content: string | null;
    tool_calls?: unknown;
    tool_call_id?: string;
    name?: string;
  }>;
  tools?: Array<Record<string, unknown>>;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  timeoutMs?: number;
  taskType?: AiTaskType;
}

export interface AiChatResponse {
  ok: true;
  text: string | null;
  message?: {
    role?: string;
    content?: string | null;
    tool_calls?: unknown[];
  };
  provider: string;
  model: string;
  usage?: AiUsage;
  requestId: string;
}

export interface AiModelCapabilities {
  chat: boolean;
  agentToolCalling: boolean;
  reasoning: boolean;
  jsonMode: boolean;
  vision: boolean;
  embeddings: boolean;
  reranking: boolean;
  freeTierUnverified: boolean;
}

export interface AiProviderAdapter {
  id: string;
  isAvailable(): boolean;
  chat(request: AiChatRequest): Promise<AiChatResponse | (AiProviderError & { ok: false })>;
  embed?(texts: string[], task: "document" | "query"): Promise<{
    ok: true;
    embeddings: number[][];
    model: string;
    usage?: AiUsage;
  } | (AiProviderError & { ok: false })>;
  rerank?(query: string, documents: string[], topK: number): Promise<{
    ok: true;
    scores: Array<{ index: number; score: number }>;
    model: string;
  } | (AiProviderError & { ok: false })>;
  capabilities: AiModelCapabilities;
}
