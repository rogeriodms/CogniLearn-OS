import type {
  AgentType,
  BuildContextInput,
  BuiltContext,
  ContextBudget,
  ContextSection,
  TruncationReport,
} from '../domain/types.js';

const AGENT_BUDGETS: Record<AgentType, ContextBudget> = {
  teacher: { agent: 'teacher', maxPromptTokens: 12_000, reservedCompletionTokens: 2_048 },
  planner: { agent: 'planner', maxPromptTokens: 10_000, reservedCompletionTokens: 1_536 },
  examiner: { agent: 'examiner', maxPromptTokens: 8_000, reservedCompletionTokens: 1_024 },
  reflection: { agent: 'reflection', maxPromptTokens: 14_000, reservedCompletionTokens: 2_048 },
  memory: { agent: 'memory', maxPromptTokens: 10_000, reservedCompletionTokens: 1_024 },
  motivation: { agent: 'motivation', maxPromptTokens: 4_000, reservedCompletionTokens: 256 },
  analytics: { agent: 'analytics', maxPromptTokens: 10_000, reservedCompletionTokens: 1_024 },
};

const SECTION_ORDER: ContextSection[] = [
  'system',
  'twin_summary',
  'memories',
  'rag',
  'history',
  'user',
];

function estimateTokens(text: string): number {
  if (!text.trim()) return 0;
  return Math.ceil(text.length / 4);
}

function truncateToTokens(text: string, maxTokens: number): string {
  const maxChars = maxTokens * 4;
  if (text.length <= maxChars) return text;
  return text.slice(0, maxChars - 3) + '...';
}

export class ContextManager {
  getBudget(agent: AgentType): ContextBudget {
    return AGENT_BUDGETS[agent];
  }

  estimateTokens(text: string): number {
    return estimateTokens(text);
  }

  buildContext(input: BuildContextInput): BuiltContext {
    const budget = this.getBudget(input.agent);
    const truncated: TruncationReport[] = [];
    let remaining = budget.maxPromptTokens;

    const sectionContent: Partial<Record<ContextSection, string>> = {
      system: input.systemPrompt,
      twin_summary: input.digitalTwin.summary,
      memories: this.formatMemories(input.memories),
      rag: this.formatRag(input.ragChunks),
      history: this.formatHistory(input.history),
      user: input.userMessage,
    };

    const includedSections: ContextSection[] = [];

    for (const section of SECTION_ORDER) {
      const raw = sectionContent[section] ?? '';
      const originalTokens = estimateTokens(raw);
      if (!raw) continue;

      if (section === 'system' || section === 'user') {
        remaining -= originalTokens;
        includedSections.push(section);
        truncated.push({ section, originalTokens, finalTokens: originalTokens, action: 'kept' });
        continue;
      }

      const allocatable = Math.min(remaining, this.sectionCap(section, budget.maxPromptTokens));
      if (allocatable <= 0) {
        truncated.push({ section, originalTokens, finalTokens: 0, action: 'dropped' });
        sectionContent[section] = '';
        continue;
      }

      if (originalTokens <= allocatable) {
        remaining -= originalTokens;
        includedSections.push(section);
        truncated.push({ section, originalTokens, finalTokens: originalTokens, action: 'kept' });
      } else {
        const trimmed = truncateToTokens(raw, allocatable);
        const finalTokens = estimateTokens(trimmed);
        sectionContent[section] = trimmed;
        remaining -= finalTokens;
        includedSections.push(section);
        truncated.push({ section, originalTokens, finalTokens, action: 'truncated' });
      }
    }

    const formattedPrompt = this.formatPrompt(sectionContent);
    return {
      sections: includedSections,
      totalTokens: estimateTokens(formattedPrompt),
      truncated,
      formattedPrompt,
    };
  }

  private sectionCap(section: ContextSection, maxPrompt: number): number {
    const caps: Partial<Record<ContextSection, number>> = {
      twin_summary: Math.floor(maxPrompt * 0.15),
      memories: Math.floor(maxPrompt * 0.15),
      rag: Math.floor(maxPrompt * 0.25),
      history: Math.floor(maxPrompt * 0.2),
    };
    return caps[section] ?? Math.floor(maxPrompt * 0.1);
  }

  private formatMemories(memories?: BuildContextInput['memories']): string {
    if (!memories?.length) return '';
    return memories.map((m, i) => `[M${i + 1}] ${m.content}`).join('\n');
  }

  private formatRag(chunks?: BuildContextInput['ragChunks']): string {
    if (!chunks?.length) return '';
    return chunks.map((c, i) => `[${i + 1}] ${c.content}`).join('\n\n');
  }

  private formatHistory(history?: BuildContextInput['history']): string {
    if (!history?.length) return '';
    return history.map((t) => `${t.role}: ${t.content}`).join('\n');
  }

  private formatPrompt(sections: Partial<Record<ContextSection, string>>): string {
    const parts: string[] = [];
    if (sections.system) parts.push(`<|im_start|>system\n${sections.system}`);
    if (sections.twin_summary) parts.push(`Student profile:\n${sections.twin_summary}`);
    if (sections.memories) parts.push(`Memories:\n${sections.memories}`);
    if (sections.rag) parts.push(`Knowledge context:\n${sections.rag}`);
    if (sections.history) parts.push(`History:\n${sections.history}`);
    if (sections.user) parts.push(`<|im_start|>user\n${sections.user}\n<|im_start|>assistant`);
    return parts.join('\n\n');
  }
}
