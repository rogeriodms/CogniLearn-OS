import type { ConceptId, LearnerId, PackId, SessionId } from '@cognilearn/shared';

export type MemoryType = 'episodic' | 'semantic' | 'procedural' | 'error';
export type MemoryStatus = 'active' | 'archived' | 'merged';

export type MasteryTrigger = 'attempt' | 'consolidation' | 'decay' | 'manual';
export type ReviewSource = 'reflection' | 'error_memory' | 'manual' | 'planner' | 'sm2_auto';
export type ReviewPriority = 'high' | 'medium' | 'low';
export type ReviewStatus = 'active' | 'suspended' | 'completed';

export type ConsolidationTrigger = 'post_ingest' | 'nightly_batch' | 'manual' | 'pre_query';
export type ConsolidationScope = 'full' | 'light' | 'ingest_batch';

export interface MemoryRecordProps {
  readonly id: string;
  readonly learnerId: LearnerId;
  readonly type: MemoryType;
  readonly content: string;
  readonly topicIds: readonly string[];
  readonly importance: number;
  readonly confidence: number;
  readonly source: string;
  readonly sourceId: string | null;
  readonly decayRate: number;
  readonly accessCount: number;
  readonly status: MemoryStatus;
  readonly metadata: Record<string, unknown>;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly lastAccessedAt: Date;
}

export interface MasterySnapshot {
  readonly at: Date;
  readonly level: number;
  readonly trigger: MasteryTrigger;
}

export interface AttemptMasteryInput {
  readonly learnerId: LearnerId;
  readonly conceptId: ConceptId;
  readonly packId: PackId;
  readonly topicName: string;
  readonly score: number;
  readonly correct: boolean;
  readonly at: Date;
}

export interface EpisodicMemoryInput {
  readonly learnerId: LearnerId;
  readonly sessionId: SessionId;
  readonly narrative: string;
  readonly conceptIds: readonly ConceptId[];
  readonly emotionalValence: number;
  readonly importance: number;
  readonly occurredAt: Date;
}

export interface ConsolidationMetrics {
  readonly validated: number;
  readonly decayed: number;
  readonly archived: number;
  readonly merged: number;
  readonly errors: number;
}

export interface ConsolidationResult {
  readonly runId: string;
  readonly metrics: ConsolidationMetrics;
  readonly success: boolean;
  readonly durationMs: number;
}

export interface ConsolidationRequest {
  readonly learnerId: LearnerId;
  readonly trigger: ConsolidationTrigger;
  readonly scope?: ConsolidationScope;
  readonly memoryIds?: readonly string[];
}
