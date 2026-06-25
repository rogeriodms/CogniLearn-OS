export type {
  ITwinRepository,
  ProcessedEventStore,
  TwinUpdateEvent,
  DigitalTwinServicePort,
  SessionCompletedPayload,
  AttemptPayload,
  MasteryUpdatedPayload,
  SessionCompletedBusPayload,
  AttemptRecordedBusPayload,
  MemoryConsolidatedBusPayload,
} from './ports.js';
export { TwinProjector } from './twin-projector.js';
export {
  DigitalTwinService,
  InMemoryTwinRepository,
  InMemoryProcessedEventStore,
  registerTwinEventHandlers,
} from './digital-twin-service.js';
export type { DigitalTwinServiceDeps } from './digital-twin-service.js';
