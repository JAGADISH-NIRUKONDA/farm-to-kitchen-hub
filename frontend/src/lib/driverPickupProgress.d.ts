export type PickupProgressStatus = 'ASSIGNED' | 'ARRIVED_AT_FARM' | 'PICKUP_IN_PROGRESS' | 'PICKED_UP';
export interface PickupProgressEvent {
  status: PickupProgressStatus;
  notes: string | null;
  created_at: string;
}
export const PICKUP_STEPS: readonly PickupProgressStatus[];
export function nextPickupStatus(status: PickupProgressStatus): PickupProgressStatus | null;
export function latestPickupEvent(history: PickupProgressEvent[], status: PickupProgressStatus): PickupProgressEvent | null;
