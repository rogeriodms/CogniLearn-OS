import type { TimestampMs } from './types.js';

export interface EntityProps {
  readonly id: string;
  readonly createdAt: TimestampMs;
  readonly updatedAt: TimestampMs;
}

export abstract class Entity<T extends EntityProps> {
  protected readonly props: T;

  protected constructor(props: T) {
    this.props = props;
  }

  get id(): string {
    return this.props.id;
  }

  get createdAt(): TimestampMs {
    return this.props.createdAt;
  }

  get updatedAt(): TimestampMs {
    return this.props.updatedAt;
  }

  equals(other: Entity<T>): boolean {
    return this.props.id === other.props.id;
  }
}

export abstract class AggregateRoot<T extends EntityProps> extends Entity<T> {
  private _version = 0;

  get version(): number {
    return this._version;
  }

  protected incrementVersion(): void {
    this._version += 1;
  }
}

export function nowTimestampMs(): TimestampMs {
  return Date.now();
}
