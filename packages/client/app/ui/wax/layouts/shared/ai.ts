import type { AskAiConfig } from '../../features/askAi'

export type AiConfig = {
  AskAiContentTransformation?: AskAiConfig['transform']
  AiOn?: boolean
  FreeTextPromptsOn?: boolean
  CustomPromptsOn?: boolean
  CustomPrompts?: string[]
}

export const askAiConfig = (ai?: AiConfig): AskAiConfig =>
  ai?.AiOn && ai.AskAiContentTransformation
    ? {
        transform: ai.AskAiContentTransformation,
        freeTextPrompts: !!ai.FreeTextPromptsOn,
        customPrompts: ai.CustomPromptsOn ? ai.CustomPrompts : [],
      }
    : {}
