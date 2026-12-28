export type EntityId = string | number;
export type EntityReference = EntityId | { id?: EntityId; _id?: EntityId };

export function entityId(value: EntityReference | null | undefined): number | null {
  const raw = typeof value === "object" && value ? (value.id ?? value._id) : value;
  if (raw === undefined || raw === null || raw === "") return null;
  const normalized = Number(raw);
  return Number.isSafeInteger(normalized) ? normalized : null;
}

export function sameEntity(
  left: EntityReference | null | undefined,
  right: EntityReference | null | undefined,
) {
  const leftId = entityId(left);
  return leftId !== null && leftId === entityId(right);
}

export function requireEntityId(value: EntityReference | null | undefined, label = "record") {
  const normalized = entityId(value);
  if (normalized === null) throw new Error(`Invalid ${label} identifier`);
  return normalized;
}
