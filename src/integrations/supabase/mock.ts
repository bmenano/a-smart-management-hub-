import type { JwtPayload, SupabaseClient } from "@supabase/supabase-js";

import { ITENS_INICIAIS } from "@/lib/catalog";
import type { Database } from "./types";

type Row = Record<string, unknown>;
type TableName = keyof Database["public"]["Tables"];

interface MockStore {
  profiles: Row[];
  contas: Row[];
  anuncios: Row[];
  guardados: Row[];
  propostas: Row[];
  mensagens: Row[];
}

interface MockUser {
  id: string;
  email: string;
}

interface MockSession {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: MockUser;
}

const SESSION_KEY = "despaxa-mock-session";
const DEMO_SELLER_ID = "00000000-0000-4000-8000-000000000099";
const GLOBAL_STORE_KEY = "__despaxa_mock_store__";

function seedStore(): MockStore {
  const now = Date.now();
  const anuncios: Row[] = ITENS_INICIAIS.map((item, idx) => ({
    id: `00000000-0000-4000-8000-${String(idx + 1).padStart(12, "0")}`,
    user_id: DEMO_SELLER_ID,
    titulo: item.titulo,
    categoria: item.categoria,
    sub: item.sub,
    preco: item.preco,
    zona: item.zona,
    local: item.local,
    distancia_m: item.distanciaM,
    foto: item.foto,
    fotos: item.fotos?.length ? item.fotos : [item.foto],
    top_ate: item.top ? new Date(now + 24 * 60 * 60 * 1000).toISOString() : null,
    vendido: item.vendido,
    created_at: new Date(now - (ITENS_INICIAIS.length - item.ordem) * 60_000).toISOString(),
  }));

  return {
    profiles: [
      {
        id: DEMO_SELLER_ID,
        nome: "Vendedor Local",
        avatar_url: null,
        created_at: new Date(now).toISOString(),
      },
    ],
    contas: [],
    anuncios,
    guardados: [],
    propostas: [],
    mensagens: [],
  };
}

function getStore(): MockStore {
  const g = globalThis as Record<string, unknown>;
  if (!g[GLOBAL_STORE_KEY]) {
    g[GLOBAL_STORE_KEY] = seedStore();
  }
  return g[GLOBAL_STORE_KEY] as MockStore;
}

function encodeBase64Url(input: string): string {
  if (typeof btoa === "function") {
    return btoa(unescape(encodeURIComponent(input)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }
  return Buffer.from(input, "utf-8").toString("base64url");
}

function decodeBase64Url(input: string): string {
  if (typeof atob === "function") {
    const padded = input.replace(/-/g, "+").replace(/_/g, "/");
    return decodeURIComponent(escape(atob(padded)));
  }
  return Buffer.from(input, "base64url").toString("utf-8");
}

function deterministicUuid(seed: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const hex = (
    (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0")
  ).slice(0, 12);
  return `00000000-0000-4000-8000-${hex}`;
}

function makeSession(email: string, id?: string): MockSession {
  const normalized = email.trim().toLowerCase();
  const userId = id ?? deterministicUuid(normalized);
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = encodeBase64Url(
    JSON.stringify({ sub: userId, email: normalized, iat: nowSec, exp: nowSec + 86400 }),
  );
  return {
    access_token: `mock.${payload}.local`,
    refresh_token: `mock-refresh-${userId}`,
    token_type: "bearer",
    expires_in: 86400,
    user: { id: userId, email: normalized },
  };
}

export function decodeMockToken(token: string): JwtPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "mock" || !parts[1]) return null;
  try {
    const parsed = JSON.parse(decodeBase64Url(parts[1])) as {
      sub?: unknown;
      email?: unknown;
      iat?: unknown;
      exp?: unknown;
    };
    if (typeof parsed.sub !== "string" || !parsed.sub) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof parsed.exp === "number" && parsed.exp < nowSec) return null;
    const claims: JwtPayload = {
      iss: "local-mock",
      sub: parsed.sub,
      aud: "authenticated",
      exp: typeof parsed.exp === "number" ? parsed.exp : nowSec + 86400,
      iat: typeof parsed.iat === "number" ? parsed.iat : nowSec,
      role: "authenticated",
      aal: "aal1",
      session_id: `mock-session-${parsed.sub}`,
    };
    if (typeof parsed.email === "string") {
      claims.email = parsed.email;
    }
    return claims;
  } catch {
    return null;
  }
}

export function ensureMockProfile(userId: string, email?: string) {
  const store = getStore();
  if (!store.profiles.some((p) => p["id"] === userId)) {
    const defaultName = email ? (email.split("@")[0] ?? "Utilizador") : "Utilizador";
    store.profiles.push({
      id: userId,
      nome: defaultName,
      avatar_url: null,
      created_at: new Date().toISOString(),
    });
  }
  if (!store.contas.some((c) => c["user_id"] === userId)) {
    store.contas.push({
      user_id: userId,
      plano: "particular",
      extras: 0,
    });
  }
}

function readBrowserSession(): MockSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MockSession;
    return parsed?.user?.id && parsed?.access_token ? parsed : null;
  } catch {
    return null;
  }
}

function writeBrowserSession(session: MockSession | null) {
  if (typeof window === "undefined") return;
  try {
    if (session) window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `00000000-0000-4000-8000-${Date.now().toString(16).slice(-12).padStart(12, "0")}`;
}

type Op = "select" | "insert" | "update" | "upsert" | "delete";

interface QueryResult<T = unknown> {
  data: T;
  error: null;
  count?: number;
}

class MockQueryBuilder implements PromiseLike<QueryResult> {
  private readonly table: TableName;
  private readonly defaultUserId: string | null;
  private op: Op = "select";
  private selectCols = "*";
  private wantCount = false;
  private headOnly = false;
  private payload: Row | Row[] | null = null;
  private onConflict: string[] = [];
  private filters: Array<(row: Row) => boolean> = [];
  private orders: Array<{ col: string; ascending: boolean }> = [];
  private maxRows: number | null = null;
  private mode: "many" | "single" | "maybeSingle" = "many";

  constructor(table: TableName, defaultUserId: string | null) {
    this.table = table;
    this.defaultUserId = defaultUserId;
  }

  select(columns = "*", options?: { count?: "exact" | "planned" | "estimated"; head?: boolean }) {
    if (this.op === "select") {
      this.selectCols = columns;
    } else {
      this.selectCols = columns;
    }
    if (options?.count === "exact") this.wantCount = true;
    if (options?.head) this.headOnly = true;
    return this;
  }

  insert(values: Row | Row[]) {
    this.op = "insert";
    this.payload = values;
    return this;
  }

  update(values: Row) {
    this.op = "update";
    this.payload = values;
    return this;
  }

  upsert(values: Row | Row[], options?: { onConflict?: string }) {
    this.op = "upsert";
    this.payload = values;
    this.onConflict = options?.onConflict ? options.onConflict.split(",").map((s) => s.trim()) : [];
    return this;
  }

  delete() {
    this.op = "delete";
    return this;
  }

  eq(column: string, value: unknown) {
    this.filters.push((row) => row[column] === value);
    return this;
  }

  neq(column: string, value: unknown) {
    this.filters.push((row) => row[column] !== value);
    return this;
  }

  in(column: string, values: unknown[]) {
    const allowed = new Set(values);
    this.filters.push((row) => allowed.has(row[column]));
    return this;
  }

  or(expression: string) {
    const clauses = expression.split(",").map((part) => {
      const firstDot = part.indexOf(".");
      const secondDot = part.indexOf(".", firstDot + 1);
      if (firstDot <= 0 || secondDot <= firstDot) return () => false;
      const col = part.slice(0, firstDot);
      const op = part.slice(firstDot + 1, secondDot);
      const val = part.slice(secondDot + 1);
      if (op === "eq") return (row: Row) => String(row[col]) === val;
      return () => false;
    });
    this.filters.push((row) => clauses.some((fn) => fn(row)));
    return this;
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.orders.push({ col: column, ascending: options?.ascending !== false });
    return this;
  }

  limit(n: number) {
    this.maxRows = n;
    return this;
  }

  single() {
    this.mode = "single";
    return this;
  }

  maybeSingle() {
    this.mode = "maybeSingle";
    return this;
  }

  private hydrateRow(row: Row): Row {
    const copy: Row = { ...row };
    if (this.table === "anuncios" && this.selectCols.includes("profiles")) {
      const store = getStore();
      const profile = store.profiles.find((p) => p["id"] === row["user_id"]);
      copy["profiles"] = profile
        ? { nome: profile["nome"], avatar_url: profile["avatar_url"] ?? null }
        : null;
    }
    return copy;
  }

  private normalizeNewRow(raw: Row): Row {
    const now = new Date().toISOString();
    const row: Row = { ...raw };
    if (this.table === "anuncios") {
      row["id"] = row["id"] ?? generateId();
      row["user_id"] = row["user_id"] ?? this.defaultUserId;
      row["created_at"] = row["created_at"] ?? now;
      row["distancia_m"] = row["distancia_m"] ?? 0;
      row["foto"] = row["foto"] ?? "";
      row["fotos"] = row["fotos"] ?? [];
      row["top_ate"] = row["top_ate"] ?? null;
      row["vendido"] = row["vendido"] ?? false;
    } else if (this.table === "propostas") {
      row["id"] = row["id"] ?? generateId();
      row["user_id"] = row["user_id"] ?? this.defaultUserId;
      row["created_at"] = row["created_at"] ?? now;
    } else if (this.table === "guardados") {
      row["user_id"] = row["user_id"] ?? this.defaultUserId;
      row["created_at"] = row["created_at"] ?? now;
    } else if (this.table === "mensagens") {
      row["id"] = row["id"] ?? generateId();
      row["created_at"] = row["created_at"] ?? now;
    } else if (this.table === "contas") {
      row["extras"] = row["extras"] ?? 0;
      row["plano"] = row["plano"] ?? "particular";
    }
    return row;
  }

  private execute(): QueryResult {
    const store = getStore();
    const tableRows = store[this.table];

    let matched: Row[] = [];
    if (this.op === "select") {
      matched = tableRows.filter((row) => this.filters.every((fn) => fn(row)));
      if (this.orders.length > 0) {
        matched = [...matched].sort((a, b) => {
          for (const { col, ascending } of this.orders) {
            const av = a[col];
            const bv = b[col];
            if (av === bv) continue;
            const cmp = String(av ?? "").localeCompare(String(bv ?? ""));
            return ascending ? cmp : -cmp;
          }
          return 0;
        });
      }
      const total = matched.length;
      if (this.maxRows !== null) matched = matched.slice(0, this.maxRows);
      const hydrated = matched.map((r) => this.hydrateRow(r));
      if (this.headOnly) {
        return { data: null, error: null, count: total };
      }
      const data =
        this.mode === "single"
          ? (hydrated[0] ?? null)
          : this.mode === "maybeSingle"
            ? (hydrated[0] ?? null)
            : hydrated;
      return this.wantCount ? { data, error: null, count: total } : { data, error: null };
    }

    if (this.op === "insert") {
      const items = Array.isArray(this.payload) ? this.payload : this.payload ? [this.payload] : [];
      const inserted = items.map((item) => {
        const row = this.normalizeNewRow(item);
        tableRows.push(row);
        return this.hydrateRow(row);
      });
      const data = this.mode === "many" ? inserted : (inserted[0] ?? null);
      return { data, error: null };
    }

    if (this.op === "upsert") {
      const items = Array.isArray(this.payload) ? this.payload : this.payload ? [this.payload] : [];
      const results = items.map((raw) => {
        const normalized = this.normalizeNewRow(raw);
        const existing =
          this.onConflict.length > 0
            ? tableRows.find((r) => this.onConflict.every((col) => r[col] === normalized[col]))
            : undefined;
        if (existing) {
          Object.assign(existing, raw);
          return this.hydrateRow(existing);
        }
        tableRows.push(normalized);
        return this.hydrateRow(normalized);
      });
      const data = this.mode === "many" ? results : (results[0] ?? null);
      return { data, error: null };
    }

    if (this.op === "update") {
      const patch = (this.payload ?? {}) as Row;
      for (const row of tableRows) {
        if (this.filters.every((fn) => fn(row))) {
          Object.assign(row, patch);
          matched.push(this.hydrateRow(row));
        }
      }
      const data = this.mode === "many" ? matched : (matched[0] ?? null);
      return { data, error: null };
    }

    // delete
    const remaining: Row[] = [];
    for (const row of tableRows) {
      if (this.filters.every((fn) => fn(row))) {
        matched.push(row);
      } else {
        remaining.push(row);
      }
    }
    store[this.table] = remaining;
    const data = this.mode === "many" ? matched : (matched[0] ?? null);
    return { data, error: null };
  }

  then<TResult1 = QueryResult, TResult2 = never>(
    onfulfilled?: ((value: QueryResult) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return Promise.resolve(this.execute()).then(onfulfilled, onrejected);
  }
}

let warned = false;
function warnMockModeOnce() {
  if (warned) return;
  warned = true;
  console.warn(
    "[AI Studio] Supabase env vars not configured — running with in-memory mock backend.",
  );
}

export function createMockSupabaseClient(defaultUserId: string | null = null) {
  warnMockModeOnce();
  return {
    from(table: TableName) {
      return new MockQueryBuilder(table, defaultUserId);
    },
    auth: {
      async getSession() {
        const session = readBrowserSession();
        return { data: { session }, error: null };
      },
      async getUser() {
        const session = readBrowserSession();
        return { data: { user: session?.user ?? null }, error: null };
      },
      async getClaims(token: string) {
        const claims = decodeMockToken(token);
        if (!claims) return { data: null, error: new Error("Invalid mock token") };
        return { data: { claims }, error: null };
      },
      async signUp({ email }: { email: string; password: string }) {
        const session = makeSession(email);
        ensureMockProfile(session.user.id, session.user.email);
        writeBrowserSession(session);
        return { data: { user: session.user, session }, error: null };
      },
      async signInWithPassword({ email }: { email: string; password: string }) {
        const session = makeSession(email);
        ensureMockProfile(session.user.id, session.user.email);
        writeBrowserSession(session);
        return { data: { user: session.user, session }, error: null };
      },
      async setSession(tokens: { access_token: string; refresh_token: string }) {
        const claims = decodeMockToken(tokens.access_token);
        if (!claims) return { data: { session: null }, error: new Error("Invalid mock token") };
        const session = makeSession(claims.email ?? "user@local", claims.sub);
        writeBrowserSession(session);
        return { data: { session }, error: null };
      },
      async signOut() {
        writeBrowserSession(null);
        return { error: null };
      },
    },
    storage: {
      from(_bucket: string) {
        return {
          async upload(path: string, _body: Blob | ArrayBuffer | Uint8Array) {
            return { data: { path }, error: null };
          },
          async remove(_paths: string[]) {
            return { data: [], error: null };
          },
          async createSignedUrls(_paths: string[], _expiresIn: number) {
            return { data: [], error: null };
          },
        };
      },
    },
  } as unknown as SupabaseClient<Database>;
}
