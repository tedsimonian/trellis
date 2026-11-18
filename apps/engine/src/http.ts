import type { ServerResponse } from 'node:http';

const BEARER = /^Bearer (.+)$/i;

export type JsonAnswer<Body> = (response: ServerResponse, status: number, body: Body) => void;

export function tokenIn(header: string | undefined): string | null {
  return BEARER.exec(header ?? '')?.[1] ?? null;
}

export function answerJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(body));
}
