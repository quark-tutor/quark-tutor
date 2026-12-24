// What the server modules that speak to Postgres share: one error, and the family's own date.

type DbError = { code?: string; message?: string } | null;

export const describeDbError = (error: DbError) => `${error?.code ?? "no code"}: ${error?.message ?? "no message"}`;

// A database call that failed for a reason the caller cannot fix by changing the request.
export class PersistError extends Error {
  constructor(what: string, error: DbError) {
    super(`${what} (${describeDbError(error)})`);
    this.name = "PersistError";
  }
}

// YYYY-MM-DD as the family's own clock reads it.
export function localDate(at: Date, timezone: string): string {
  const format = (zone: string) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
  try {
    return format(timezone);
  } catch {
    return format("UTC");
  }
}

const PAGE = 1_000; // the most rows the Data API returns to one request

type Page = PromiseLike<{ data: unknown; error: DbError }>;

// Every row of a query that may be longer than one page. The query must have a fixed order.
export async function readAllRows<T>(what: string, page: (from: number, to: number) => Page): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new PersistError(what, error);
    const got = (data ?? []) as T[];
    rows.push(...got);
    if (got.length < PAGE) return rows;
  }
}
