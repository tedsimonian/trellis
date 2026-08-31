import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  FINGERPRINTED_EAS_COMMANDS,
  GENERATED_NATIVE_PROJECT_DIRS,
  easRefusal,
} from './generated-native-projects';

/**
 * The guard that stops this project publishing from a tree EAS was never sent.
 *
 * Two halves are tested, because either one alone leaves the hole open. The
 * rule itself is pure and is exercised directly. The wiring is read off the
 * repository's own `package.json`: a rule nothing calls is a rule that does not
 * run, and the way this hole reopens is somebody adding a second route to `eas`
 * beside the guarded one.
 */

/** The repository root, from this file. */
const REPO_ROOT = path.resolve(import.meta.dirname, '../../..');

/** The wrapper every EAS command has to be routed through. */
const EAS_WRAPPER = 'apps/app/scripts/eas.ts';

/**
 * The root scripts that start EAS, and so the ones that have to be guarded.
 *
 * Named rather than pattern-matched, because the whole point of the check is
 * that a new route to `eas` is noticed: a pattern would quietly cover whatever
 * shape somebody added next, and a list fails until somebody has said which of
 * the two this new script is.
 */
const ROOT_SCRIPTS_THAT_RUN_EAS = [
  'eas',
  'app:build:android',
  'app:build:develop',
  'app:update',
] as const;

/**
 * The shape the passthrough had before the guard, which must not come back.
 *
 * `pnpm --filter @trellis/app exec eas` reaches EAS with nothing in front of
 * it, so a script written that way is a hole whatever else is guarded.
 */
const UNGUARDED_PASSTHROUGH = 'exec eas';

/**
 * Reads the repository's own scripts off disk.
 *
 * @returns Every root script, by name.
 */
function rootScripts(): Record<string, string> {
  const packageJson: unknown = JSON.parse(
    readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'),
  );
  const scripts = (packageJson as { scripts?: Record<string, string> }).scripts;
  expect(scripts).toBeDefined();
  return scripts ?? {};
}

describe('the generated native project guard', () => {
  it('lets every command through on a clean tree', () => {
    for (const command of [...FINGERPRINTED_EAS_COMMANDS, 'workflow:run', 'credentials']) {
      expect(easRefusal([command], [])).toBeNull();
    }
  });

  it('refuses each fingerprinted command while a native project is on disk', () => {
    for (const command of FINGERPRINTED_EAS_COMMANDS) {
      const refusal = easRefusal([command, '--profile', 'develop'], ['android']);
      expect(refusal).toContain(`eas ${command}`);
      expect(refusal).toContain('apps/app/android');
      expect(refusal).toContain('rm -rf apps/app/android');
    }
  });

  it('lets a command that reads no fingerprint here through anyway', () => {
    for (const command of ['workflow:run', 'credentials', 'env:set', '--version']) {
      expect(easRefusal([command], ['android', 'ios'])).toBeNull();
    }
  });

  it('names every directory that is really there, and no others', () => {
    const refusal = easRefusal(['build'], [...GENERATED_NATIVE_PROJECT_DIRS]);
    expect(refusal).toContain('rm -rf apps/app/android apps/app/ios');
    expect(easRefusal(['build'], ['ios'])).not.toContain('apps/app/android');
  });

  it('treats a bare `eas` with no command as nothing to refuse', () => {
    expect(easRefusal([], ['android'])).toBeNull();
  });

  it('is what every root script that runs EAS goes through', () => {
    const scripts = rootScripts();
    for (const name of ROOT_SCRIPTS_THAT_RUN_EAS) {
      expect(scripts[name] ?? '').toContain(EAS_WRAPPER);
    }
  });

  it('leaves no root script reaching EAS with nothing in front of it', () => {
    for (const [name, body] of Object.entries(rootScripts())) {
      expect(`${name}: ${body}`).not.toContain(UNGUARDED_PASSTHROUGH);
    }
  });
});
