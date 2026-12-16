export type DeliveryProgressStatus = 'PICKED_UP' | 'IN_TRANSIT' | 'ARRIVED_AT_DESTINATION' | 'DELIVERED';
export interface DeliveryProgressEvent {
  previous_status: DeliveryProgressStatus | null;
  new_status: DeliveryProgressStatus;
  updated_by: number;
  notes: string | null;
  created_at: string;
}
export const DELIVERY_STEPS: readonly DeliveryProgressStatus[];
export function nextDeliveryStatus(status: DeliveryProgressStatus): DeliveryProgressStatus | null;
export function latestDeliveryEvent(history: DeliveryProgressEvent[], status: DeliveryProgressStatus): DeliveryProgressEvent | null;
