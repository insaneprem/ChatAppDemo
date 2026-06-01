/**
 * Represents a distributed logical Vector Clock for capturing causal relationships.
 */
export class VectorClock {
  public clock: Record<string, number>;

  constructor(clock: Record<string, number> = {}) {
    this.clock = { ...clock };
  }

  /**
   * Increments the logical counter for a specific node/device.
   */
  public tick(nodeId: string): void {
    this.clock[nodeId] = (this.clock[nodeId] || 0) + 1;
  }

  /**
   * Merges this vector clock with another, keeping the maximum logical times.
   */
  public merge(other: VectorClock): void {
    const allKeys = new Set([...Object.keys(this.clock), ...Object.keys(other.clock)]);
    for (const key of allKeys) {
      this.clock[key] = Math.max(this.clock[key] || 0, other.clock[key] || 0);
    }
  }

  /**
   * Clones the vector clock.
   */
  public clone(): VectorClock {
    return new VectorClock(this.clock);
  }

  /**
   * Compares this vector clock to another.
   * 
   * Returns:
   *  -1 : If this clock is causally before other (strict ancestor: this < other)
   *   1 : If this clock is causally after other (strict descendant: this > other)
   *   0 : If the clocks are concurrent (conflict/fork) or identical
   */
  public compare(other: VectorClock): number {
    let lessThanOrEqual = true;
    let greaterThanOrEqual = true;
    let strictlyLess = false;
    let strictlyGreater = false;

    const allKeys = new Set([...Object.keys(this.clock), ...Object.keys(other.clock)]);

    for (const key of allKeys) {
      const v1 = this.clock[key] || 0;
      const v2 = other.clock[key] || 0;

      if (v1 < v2) {
        greaterThanOrEqual = false;
        strictlyLess = true;
      }
      if (v1 > v2) {
        lessThanOrEqual = false;
        strictlyGreater = true;
      }
    }

    if (lessThanOrEqual && strictlyLess) return -1;
    if (greaterThanOrEqual && strictlyGreater) return 1;
    return 0; // Concurrent conflict or identical
  }

  /**
   * Serializes the clock for transmission.
   */
  public serialize(): string {
    return JSON.stringify(this.clock);
  }

  /**
   * Deserializes a clock string.
   */
  public static deserialize(serialized: string): VectorClock {
    try {
      return new VectorClock(JSON.parse(serialized));
    } catch {
      return new VectorClock();
    }
  }
}

/**
 * State-based CRDT Last-Write-Wins (LWW) Register for deterministic conflict resolution.
 */
export class LWWRegister<T> {
  private value: T;
  private timestamp: number;
  private clientId: string;

  constructor(initialValue: T, timestamp: number = Date.now(), clientId = '') {
    this.value = initialValue;
    this.timestamp = timestamp;
    this.clientId = clientId;
  }

  /**
   * Reads the current value of the register.
   */
  public getValue(): T {
    return this.value;
  }

  /**
   * Reads the current timestamp of the register.
   */
  public getTimestamp(): number {
    return this.timestamp;
  }

  /**
   * Reads the client/replica ID of the last writer.
   */
  public getClientId(): string {
    return this.clientId;
  }

  /**
   * Updates the value of the register if the new write is causally newer.
   */
  public set(newValue: T, timestamp: number = Date.now(), clientId = ''): void {
    if (
      timestamp > this.timestamp || 
      (timestamp === this.timestamp && clientId > this.clientId)
    ) {
      this.value = newValue;
      this.timestamp = timestamp;
      this.clientId = clientId;
    }
  }

  /**
   * Merges this register with another, choosing the value with the higher timestamp,
   * using the client ID as a deterministic tie-breaker for identical timestamps.
   */
  public merge(other: LWWRegister<T>): void {
    this.set(other.value, other.timestamp, other.clientId);
  }
}
