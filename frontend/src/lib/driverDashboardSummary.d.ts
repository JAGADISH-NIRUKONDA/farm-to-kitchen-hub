import type { Order } from '@/types';

export interface DriverDeliverySummary {
  today: number;
  completed: number;
  pending: number;
}

export function getLocalDateKey(date?: Date): string;
export function summarizeDriverDeliveries(deliveries: Order[], today?: string): DriverDeliverySummary;
