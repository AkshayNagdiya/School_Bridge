import { OrderStatus } from '@prisma/client';
import { ApiError } from '../utils/ApiError';

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  DRAFT: ['SENT', 'CANCELLED'],
  SENT: ['QUOTED', 'CANCELLED'],
  QUOTED: ['ACCEPTED', 'REJECTED', 'CANCELLED'],
  ACCEPTED: ['IN_PRODUCTION', 'CANCELLED', 'DISPUTED'],
  IN_PRODUCTION: ['DISPATCHED', 'CANCELLED', 'DISPUTED'],
  DISPATCHED: ['DELIVERED', 'DISPUTED'],
  DELIVERED: ['COMPLETED', 'DISPUTED'],
  COMPLETED: ['DISPUTED'],
  CANCELLED: [],
  REJECTED: [],
  DISPUTED: ['COMPLETED', 'CANCELLED'],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransition(from, to)) {
    throw ApiError.badRequest(
      'INVALID_ORDER_TRANSITION',
      `Cannot move order from ${from} to ${to}`,
    );
  }
}

export function nextStatuses(from: OrderStatus): OrderStatus[] {
  return TRANSITIONS[from] ?? [];
}
