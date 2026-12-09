export type ResourceEventAction = 'created' | 'updated' | 'deleted' | 'lock.changed';

export class ResourceEvent {
  constructor(
    public readonly resourceName: string,
    public readonly resourceId: string,
    public readonly action: ResourceEventAction,
    public readonly payload: Record<string, unknown>,
  ) {
    if (this.payload && !('event' in this.payload)) {
      this.payload.event = action;
    }
  }

  get topic(): string {
    return `${this.resourceName}/${this.resourceId}`;
  }
}
