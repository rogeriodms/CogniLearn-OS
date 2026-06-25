import type { DomainEventEnvelope } from './domain-event-envelope.js';

export type EventHandler<T = unknown> = (
  envelope: DomainEventEnvelope<T>,
) => Promise<void> | void;

export type Unsubscribe = () => void;

export interface IEventBus {
  publish(envelope: DomainEventEnvelope): Promise<void>;
  publishAll(envelopes: readonly DomainEventEnvelope[]): Promise<void>;
  subscribe<T>(eventType: string, handler: EventHandler<T>): Unsubscribe;
  subscribeAll(handler: EventHandler): Unsubscribe;
}

export class InProcessEventBus implements IEventBus {
  private readonly handlers = new Map<string, EventHandler[]>();
  private readonly globalHandlers: EventHandler[] = [];
  private readonly processedIds = new Set<string>();

  async publish(envelope: DomainEventEnvelope): Promise<void> {
    if (this.processedIds.has(envelope.eventId)) {
      return;
    }

    const typeHandlers = this.handlers.get(envelope.eventType) ?? [];
    const all = [...typeHandlers, ...this.globalHandlers];

    for (const handler of all) {
      try {
        await handler(envelope);
      } catch {
        // Handler error isolation: continue dispatching to remaining handlers
      }
    }

    this.processedIds.add(envelope.eventId);
  }

  subscribe<T>(eventType: string, handler: EventHandler<T>): Unsubscribe {
    const list = this.handlers.get(eventType) ?? [];
    const wrapped = handler as EventHandler;
    list.push(wrapped);
    this.handlers.set(eventType, list);

    return () => {
      const idx = list.indexOf(wrapped);
      if (idx >= 0) {
        list.splice(idx, 1);
      }
    };
  }

  subscribeAll(handler: EventHandler): Unsubscribe {
    this.globalHandlers.push(handler);
    return () => {
      const idx = this.globalHandlers.indexOf(handler);
      if (idx >= 0) {
        this.globalHandlers.splice(idx, 1);
      }
    };
  }

  async publishAll(envelopes: readonly DomainEventEnvelope[]): Promise<void> {
    for (const envelope of envelopes) {
      await this.publish(envelope);
    }
  }

  clearProcessedIds(): void {
    this.processedIds.clear();
  }
}
