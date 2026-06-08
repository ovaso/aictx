export function createId(prefix: string): string {
  const random = crypto.randomUUID();
  return `${prefix}_${random}`;
}
