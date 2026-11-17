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
