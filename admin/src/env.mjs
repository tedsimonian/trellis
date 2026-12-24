import { readFileSync } from 'node:fs';

/**
 * Reads a trimmed environment value, or an empty string when it is unset.
 *
 * @param name - Environment variable name
 * @returns The trimmed value, or an empty string
 */
export function readEnv(name) {
  const value = process.env[name];
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : '';
}

/**
 * Loads KEY=VALUE lines from the repository .env when a name is still unset.
 * Hosted processes already carry their own environment and skip a missing file.
 *
 * @param filePath - Absolute path of the env file
 */
export function loadEnvFile(filePath) {
  let text = '';
  try {
    text = readFileSync(filePath, 'utf8');
  } catch {
    return;
  }
  for (const line of text.split('\n')) {
    applyEnvLine(line);
  }
}

function applyEnvLine(line) {
  const trimmed = line.trim();
  if (trimmed === '' || trimmed.startsWith('#')) return;
  const cut = trimmed.indexOf('=');
  if (cut <= 0) return;
  const name = trimmed.slice(0, cut).trim();
  if (readEnv(name) !== '') return;
  process.env[name] = unquote(trimmed.slice(cut + 1).trim());
}

function unquote(value) {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}
