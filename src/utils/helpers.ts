/**
 * Calculates the distance between two points in meters using the Haversine formula.
 */
export function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Sorts items by roll number in ascending order.
 * Items with roll numbers are placed first (sorted numerically),
 * followed by items without roll numbers.
 */
export function sortByRollNumber<T extends { rollNumber?: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    // Both have roll numbers - sort numerically
    if (a.rollNumber !== undefined && b.rollNumber !== undefined) {
      return a.rollNumber - b.rollNumber;
    }
    // Only a has roll number - comes first
    if (a.rollNumber !== undefined) return -1;
    // Only b has roll number - b comes first
    if (b.rollNumber !== undefined) return 1;
    // Neither has roll number - maintain original order
    return 0;
  });
}
