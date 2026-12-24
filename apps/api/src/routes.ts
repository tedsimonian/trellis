export function routeKey(method: string, path: string): string {
  return `${method} ${path}`;
}

export function matchesPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}
