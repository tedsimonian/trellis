// Structurally what `supabase-js` accepts for its `auth.storage` option, restated rather than
// imported because it declares that type in `@supabase/auth-js` rather than in its own surface.
export interface SessionStore {
  getItem(key: string): Promise<string | null>;

  setItem(key: string, value: string): Promise<void>;

  removeItem(key: string): Promise<void>;
}

export interface EntryStore {
  read(name: string): Promise<string | null>;

  write(name: string, value: string): Promise<void>;

  erase(name: string): Promise<void>;
}
