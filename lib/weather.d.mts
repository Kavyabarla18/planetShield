export function refresh(db: import("pg").ClientBase, place: { id: number; lat: number; lon: number }): Promise<string | null>;
