import { randomUUID } from "node:crypto";

// For tests only. A small in-memory stand-in for the Data API client: just the calls the Kernel's
// server modules make. It keeps the rules of the real tables they rely on: (child_id, cartridge_id)
// is unique in cartridge_states, and an update touches only the rows its filters match.

export type Row = Record<string, unknown>;
type Reply = { data: unknown; error: { code?: string; message: string } | null };

const UNIQUE: Record<string, string[]> = {
  cartridge_states: ["child_id", "cartridge_id"],
  skill_states: ["child_id", "skill_key"],
};

export class FakeDb {
  tables: Record<string, Row[]> = {};
  // Make one kind of call fail, e.g. { table: "learning_events", op: "insert" }.
  failing: { table: string; op: string } | null = null;
  calls: Array<{ table: string; op: string }> = [];

  rows(table: string): Row[] {
    return (this.tables[table] ??= []);
  }
  from(table: string): FakeQuery {
    return new FakeQuery(this, table);
  }
}

class FakeQuery implements PromiseLike<Reply> {
  private op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private filters: Array<(row: Row) => boolean> = [];
  private payload: Row[] = [];
  private conflictKeys: string[] = [];
  private sort: { column: string; ascending: boolean } | null = null;
  private window: { from: number; to: number } | null = null;
  private ignoreDuplicates = false;
  private aliases: Array<{ as: string; column: string; key: string }> = [];
  private shape: "many" | "single" | "maybeSingle" = "many";
  private db: FakeDb;
  private table: string;

  constructor(db: FakeDb, table: string) {
    this.db = db;
    this.table = table;
  }

  // Only a column read out of JSON under another name ("tagline:payload->>tagline") matters here.
  select(columns = ""): this {
    this.aliases = [...columns.matchAll(/(\w+):(\w+)->>(\w+)/g)].map(([, as, column, key]) => ({ as, column, key }));
    return this;
  }
  insert(rows: Row | Row[]): this {
    this.op = "insert";
    this.payload = Array.isArray(rows) ? rows : [rows];
    return this;
  }
  update(patch: Row): this {
    this.op = "update";
    this.payload = [patch];
    return this;
  }
  upsert(rows: Row | Row[], options: { onConflict: string; ignoreDuplicates?: boolean }): this {
    this.op = "upsert";
    this.payload = Array.isArray(rows) ? rows : [rows];
    this.conflictKeys = options.onConflict.split(",");
    this.ignoreDuplicates = options.ignoreDuplicates === true;
    return this;
  }
  delete(): this {
    this.op = "delete";
    return this;
  }
  eq(column: string, value: unknown): this {
    this.filters.push((row) => row[column] === value);
    return this;
  }
  is(column: string, value: null): this {
    this.filters.push((row) => (row[column] ?? null) === value);
    return this;
  }
  in(column: string, values: unknown[]): this {
    this.filters.push((row) => values.includes(row[column]));
    return this;
  }
  gte(column: string, value: string): this {
    this.filters.push((row) => String(row[column]) >= value);
    return this;
  }
  order(column: string, options: { ascending: boolean }): this {
    this.sort = { column, ascending: options.ascending };
    return this;
  }
  limit(count: number): this {
    this.window = { from: 0, to: count - 1 };
    return this;
  }
  range(from: number, to: number): this {
    this.window = { from, to };
    return this;
  }
  maybeSingle(): this {
    this.shape = "maybeSingle";
    return this;
  }
  single(): this {
    this.shape = "single";
    return this;
  }
  then<A = Reply, B = never>(resolve?: ((value: Reply) => A | PromiseLike<A>) | null, reject?: ((reason: unknown) => B | PromiseLike<B>) | null): Promise<A | B> {
    return Promise.resolve(this.run()).then(resolve, reject);
  }

  private run(): Reply {
    this.db.calls.push({ table: this.table, op: this.op });
    if (this.db.failing?.table === this.table && this.db.failing.op === this.op) {
      return { data: null, error: { code: "XX000", message: `simulated ${this.op} failure on ${this.table}` } };
    }
    const rows = this.db.rows(this.table);
    const matches = (row: Row) => this.filters.every((filter) => filter(row));
    let out: Row[] = [];

    if (this.op === "select") {
      out = rows.filter(matches);
      if (this.sort) {
        const { column, ascending } = this.sort;
        out = [...out].sort((a, b) => (String(a[column]) < String(b[column]) ? -1 : 1) * (ascending ? 1 : -1));
      }
      if (this.window) out = out.slice(this.window.from, this.window.to + 1);
      out = out.map((row) => ({
        ...row,
        ...Object.fromEntries(this.aliases.map(({ as, column, key }) => [as, (row[column] as Row | undefined)?.[key] ?? null])),
      }));
    } else if (this.op === "insert") {
      const unique = UNIQUE[this.table];
      for (const row of this.payload) {
        if (unique && rows.some((existing) => unique.every((key) => existing[key] === row[key]))) {
          return { data: null, error: { code: "23505", message: "duplicate key value violates unique constraint" } };
        }
        const stored = { ...(this.table === "sessions" || this.table === "review_queue" ? { id: randomUUID() } : {}), ...row };
        rows.push(stored);
        out.push(stored);
      }
    } else if (this.op === "update") {
      for (const row of rows.filter(matches)) {
        Object.assign(row, this.payload[0]);
        out.push(row);
      }
    } else if (this.op === "upsert") {
      for (const row of this.payload) {
        const existing = rows.find((candidate) => this.conflictKeys.every((key) => candidate[key] === row[key]));
        if (existing && this.ignoreDuplicates) continue;
        if (existing) Object.assign(existing, row);
        else rows.push({ created_at: new Date(0).toISOString(), ...row });
        out.push(existing ?? row);
      }
    } else {
      this.db.tables[this.table] = rows.filter((row) => !matches(row));
    }

    if (this.shape === "many") return { data: out.map((row) => ({ ...row })), error: null };
    if (out.length === 0 && this.shape === "single") return { data: null, error: { code: "PGRST116", message: "no rows" } };
    return { data: out[0] ? { ...out[0] } : null, error: null };
  }
}
