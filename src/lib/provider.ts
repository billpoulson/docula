import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import type { LLMProvider } from "./types";

export function getModel(
  provider: LLMProvider,
  apiKey: string,
  modelId: string
) {
  switch (provider) {
    case "openai": {
      const openai = createOpenAI({
        apiKey: apiKey || process.env.OPENAI_API_KEY,
      });
      return openai(modelId || "gpt-4o");
    }
    case "anthropic": {
      const anthropic = createAnthropic({
        apiKey: apiKey || process.env.ANTHROPIC_API_KEY,
      });
      return anthropic(modelId || "claude-sonnet-4-20250514");
    }
    case "cursor":
      throw new Error("Cursor agent is handled separately; do not call getModel for cursor");
    default:
      throw new Error(`Unsupported provider: ${provider}`);
  }
}
