import type { LearnerId } from '@cognilearn/shared';
import type { AnalyticsEvent } from '../domain/analytics-event.js';
import type { IAnalyticsRepository } from '../application/ports/analytics-repository.port.js';

export class InMemoryAnalyticsRepository implements IAnalyticsRepository {
  private readonly events: AnalyticsEvent[] = [];
  private readonly eventIds = new Set<string>();

  async append(event: AnalyticsEvent): Promise<void> {
    if (this.eventIds.has(event.id)) return;
    this.eventIds.add(event.id);
    this.events.push(event);
  }

  async appendBatch(events: AnalyticsEvent[]): Promise<void> {
    for (const event of events) {
      await this.append(event);
    }
  }

  async findByLearner(learnerId: LearnerId, from?: Date, to?: Date): Promise<AnalyticsEvent[]> {
    return this.events
      .filter((event) => event.learnerId === learnerId)
      .filter((event) => {
        if (from && event.timestamp < from) return false;
        if (to && event.timestamp > to) return false;
        return true;
      })
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }

  async hasEvent(eventId: AnalyticsEvent['id']): Promise<boolean> {
    return this.eventIds.has(eventId);
  }

  async purge(learnerId: LearnerId): Promise<void> {
    const remaining = this.events.filter((event) => event.learnerId !== learnerId);
    this.events.length = 0;
    this.events.push(...remaining);
    this.eventIds.clear();
    for (const event of this.events) {
      this.eventIds.add(event.id);
    }
  }
}
