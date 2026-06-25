import { createEventId, DOMAIN_EVENT_SCHEMA_VERSION } from '@cognilearn/shared';
import type { LearnerId } from '@cognilearn/shared';
import type {
  AnalyticsEvent,
  AnalyticsEventInput,
  LearnerKpis,
  MasteryGrowthKpi,
  StreakKpi,
  StudyTimeKpi,
} from '../domain/analytics-event.js';
import { addDays, toDateKey, daysBetweenDates } from '../domain/analytics-event.js';
import type { IAnalyticsRepository, IngestResult } from './ports/analytics-repository.port.js';
import { InMemoryAnalyticsRepository } from '../infrastructure/in-memory-analytics-repository.js';

const QUALIFIED_SESSION_MINUTES = 5;

export interface DailyStats {
  readonly date: string;
  readonly minutesStudied: number;
  readonly reviewsCompleted: number;
  readonly accuracy: number;
}

export interface AnalyticsSummary {
  readonly streakDays: number;
  readonly today: DailyStats;
  readonly week: readonly DailyStats[];
}

export interface LocalAnalyticsServiceOptions {
  repository?: IAnalyticsRepository;
  now?: () => Date;
}

export class LocalAnalyticsService {
  private readonly longestStreaks = new Map<string, number>();

  constructor(
    private readonly repository: IAnalyticsRepository = new InMemoryAnalyticsRepository(),
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async ingest(input: AnalyticsEventInput): Promise<IngestResult> {
    const event: AnalyticsEvent = {
      ...input,
      id: createEventId(crypto.randomUUID()),
    };

    if (await this.repository.hasEvent(event.id)) {
      return { accepted: 0, duplicates: 1 };
    }

    await this.repository.append(event);
    return { accepted: 1, duplicates: 0 };
  }

  async ingestBatch(inputs: AnalyticsEventInput[]): Promise<IngestResult> {
    let accepted = 0;
    let duplicates = 0;
    for (const input of inputs) {
      const result = await this.ingest(input);
      accepted += result.accepted;
      duplicates += result.duplicates;
    }
    return { accepted, duplicates };
  }

  async getStudyTime(learnerId: LearnerId, days = 30): Promise<StudyTimeKpi> {
    const events = await this.getSessionEvents(learnerId, days);
    const dailyMap = new Map<string, number>();

    for (const event of events) {
      const minutes = this.extractActiveMinutes(event);
      if (minutes <= 0) continue;
      const dateKey = toDateKey(event.timestamp);
      dailyMap.set(dateKey, (dailyMap.get(dateKey) ?? 0) + minutes);
    }

    const dailyBreakdown = [...dailyMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, minutes]) => ({ date, minutes }));

    const totalMinutes = dailyBreakdown.reduce((sum, entry) => sum + entry.minutes, 0);
    const averagePerDay = dailyBreakdown.length > 0 ? totalMinutes / dailyBreakdown.length : 0;

    return { totalMinutes, dailyBreakdown, averagePerDay };
  }

  async getStreak(learnerId: LearnerId): Promise<StreakKpi> {
    const events = await this.repository.findByLearner(learnerId);
    const qualifiedDates = new Set<string>();

    for (const event of events) {
      if (this.isQualifiedSessionEvent(event)) {
        qualifiedDates.add(toDateKey(event.timestamp));
      }
    }

    const sortedDates = [...qualifiedDates].sort();
    const today = toDateKey(this.clock());

    let current = 0;
    let longest = this.longestStreaks.get(learnerId) ?? 0;
    let run = 0;
    let previous: string | null = null;

    for (const date of sortedDates) {
      if (previous === null || daysBetweenDates(previous, date) === 1) {
        run += 1;
      } else {
        run = 1;
      }
      longest = Math.max(longest, run);
      previous = date;
    }

    this.longestStreaks.set(learnerId, longest);

    if (sortedDates.length > 0) {
      let cursor = today;
      while (qualifiedDates.has(cursor)) {
        current += 1;
        cursor = toDateKey(addDays(new Date(`${cursor}T00:00:00Z`), -1));
      }
    }

    const lastQualifiedDate = sortedDates.at(-1) ?? null;

    return {
      current,
      longest,
      lastQualifiedDate,
      isActiveToday: qualifiedDates.has(today),
    };
  }

  async getMasteryGrowth(learnerId: LearnerId, days = 30): Promise<MasteryGrowthKpi> {
    const from = addDays(this.clock(), -days);
    const events = await this.repository.findByLearner(learnerId, from);
    const masteryEvents = events.filter((event) => event.type === 'mastery_updated');

    const points = masteryEvents.map((event) => ({
      date: toDateKey(event.timestamp),
      score: Number(event.properties.globalMastery ?? event.properties.newScore ?? 0),
    }));

    const startScore = points[0]?.score ?? 0;
    const endScore = points.at(-1)?.score ?? startScore;
    const absoluteDelta = endScore - startScore;
    const percentDelta = (absoluteDelta / Math.max(startScore, 0.01)) * 100;
    const trend =
      Math.abs(absoluteDelta) < 0.02 ? 'stable' : absoluteDelta > 0 ? 'up' : 'down';

    return {
      startScore,
      endScore,
      absoluteDelta,
      percentDelta,
      trend,
      points,
    };
  }

  async getKpis(learnerId: LearnerId, days = 30): Promise<LearnerKpis> {
    const [studyTime, streak, masteryGrowth] = await Promise.all([
      this.getStudyTime(learnerId, days),
      this.getStreak(learnerId),
      this.getMasteryGrowth(learnerId, days),
    ]);

    return { studyTime, streak, masteryGrowth };
  }

  async getSummary(learnerId?: LearnerId): Promise<AnalyticsSummary> {
    const todayKey = toDateKey(this.clock());
    if (!learnerId) {
      return {
        streakDays: 0,
        today: { date: todayKey, minutesStudied: 0, reviewsCompleted: 0, accuracy: 0 },
        week: [],
      };
    }

    const [studyTime, streak] = await Promise.all([
      this.getStudyTime(learnerId, 7),
      this.getStreak(learnerId),
    ]);

    const week: DailyStats[] = studyTime.dailyBreakdown.map((entry) => ({
      date: entry.date,
      minutesStudied: entry.minutes,
      reviewsCompleted: 0,
      accuracy: 0,
    }));

    const todayMinutes =
      studyTime.dailyBreakdown.find((entry) => entry.date === todayKey)?.minutes ?? 0;

    return {
      streakDays: streak.current,
      today: {
        date: todayKey,
        minutesStudied: todayMinutes,
        reviewsCompleted: 0,
        accuracy: 0,
      },
      week,
    };
  }

  async trackEvent(
    eventType: string,
    payload: Record<string, unknown> = {},
    learnerId: LearnerId = '00000000-0000-4000-8000-000000000001' as LearnerId,
  ): Promise<void> {
    await this.ingest({
      learnerId,
      type: 'custom',
      timestamp: this.clock(),
      aggregateId: learnerId,
      aggregateType: 'AnalyticsStream',
      schemaVersion: DOMAIN_EVENT_SCHEMA_VERSION,
      properties: Object.fromEntries(
        Object.entries({ sdkEventType: eventType, ...payload }).map(([key, value]) => [
          key,
          typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
            ? value
            : String(value),
        ]),
      ),
    });
  }

  async exportEvents(learnerId: LearnerId, since?: Date): Promise<AnalyticsEvent[]> {
    return this.repository.findByLearner(learnerId, since);
  }

  private async getSessionEvents(learnerId: LearnerId, days: number): Promise<AnalyticsEvent[]> {
    const from = addDays(this.clock(), -days);
    const events = await this.repository.findByLearner(learnerId, from);
    return events.filter(
      (event) => event.type === 'session_completed' || event.type === 'session_aborted',
    );
  }

  private extractActiveMinutes(event: AnalyticsEvent): number {
    const minutes = Number(event.properties.activeDurationMin ?? 0);
    if (event.type === 'session_completed') {
      return minutes;
    }
    if (event.type === 'session_aborted' && minutes >= QUALIFIED_SESSION_MINUTES) {
      return minutes;
    }
    return 0;
  }

  private isQualifiedSessionEvent(event: AnalyticsEvent): boolean {
    if (event.type === 'session_completed') {
      return Number(event.properties.activeDurationMin ?? 0) >= QUALIFIED_SESSION_MINUTES;
    }
    if (event.type === 'session_aborted') {
      return Number(event.properties.activeDurationMin ?? 0) >= QUALIFIED_SESSION_MINUTES;
    }
    if (event.type === 'review_completed') {
      return Number(event.properties.quality ?? 0) >= 3;
    }
    return false;
  }
}

export function createLocalAnalyticsService(
  options: LocalAnalyticsServiceOptions = {},
): LocalAnalyticsService {
  return new LocalAnalyticsService(options.repository, options.now);
}
