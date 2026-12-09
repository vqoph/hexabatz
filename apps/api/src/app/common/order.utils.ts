/**
 * Calculates the next order value for a collection of items with order property
 * @param items Array of items with an order property
 * @param providedOrder Optional order value provided by the user
 * @returns The order value to use (providedOrder if valid, otherwise calculated next order)
 */
export function calculateOrder<T extends { order: number }>(
  items: T[],
  providedOrder?: number | null,
): number {
  // Use provided order if it's a valid number
  if (providedOrder !== undefined && providedOrder !== null) {
    return providedOrder;
  }

  // Calculate next order as max + 1
  const maxOrder = items.length > 0 ? Math.max(...items.map((item) => item.order)) : 0;
  return maxOrder + 1;
}
