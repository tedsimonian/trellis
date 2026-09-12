import { describe, expect, it } from 'vitest';

import {
  bindingNamed,
  bindingsWriting,
  copyByBinding,
  moduleRequested,
  whatEachScreenReaches,
  type Binding,
  type ReadModule,
} from './what-the-screen-reaches.js';

/**
 * The walk that binds a line to the screen that draws it.
 *
 * Every case here builds its own tree rather than reading the app, so what is
 * being proved is the rule and not the app's own shape on the day it was
 * written. `written-in.test.ts` is where the same walk is run over the real
 * catalogue.
 */

/** A tree of modules, as a reader over them. */
function tree(modules: Readonly<Record<string, string>>): ReadModule {
  return (asked) => modules[asked] ?? null;
}

/**
 * What one binding of a tree reaches.
 *
 * @param modules - The tree.
 * @param entry - Where the walk starts.
 * @returns The bindings reached, as `bindingNamed` writes them.
 */
function reachedIn(modules: Readonly<Record<string, string>>, entry: Binding): ReadonlySet<string> {
  return whatEachScreenReaches(tree(modules))(entry);
}

describe('whatEachScreenReaches', () => {
  it('reaches the export a screen names and no other export of that module', () => {
    const reached = reachedIn(
      {
        'a/screen.tsx': "import { SHOWN } from './copy';\nexport const Screen = SHOWN;",
        'a/copy.ts': "export const SHOWN = 'Shown';\nexport const HIDDEN = 'Hidden';",
      },
      { module: 'a/screen.tsx', name: 'Screen' },
    );

    expect(reached).toContain(bindingNamed({ module: 'a/copy.ts', name: 'SHOWN' }));
    expect(reached).not.toContain(bindingNamed({ module: 'a/copy.ts', name: 'HIDDEN' }));
  });

  it('follows a name through the module that only passes it on', () => {
    const reached = reachedIn(
      {
        'a/screen.tsx': "import { drawIt } from './middle';\nexport const Screen = drawIt;",
        'a/middle.ts':
          "import { SHOWN } from './copy';\nexport function drawIt() { return SHOWN; }",
        'a/copy.ts': "export const SHOWN = 'Shown';",
      },
      { module: 'a/screen.tsx', name: 'Screen' },
    );

    expect(reached).toContain(bindingNamed({ module: 'a/copy.ts', name: 'SHOWN' }));
  });

  it('follows a re-export, which names the module it came from', () => {
    const reached = reachedIn(
      {
        'a/screen.tsx': "import { SHOWN } from './all';\nexport const Screen = SHOWN;",
        'a/all.ts': "export { SHOWN } from './copy';",
        'a/copy.ts': "export const SHOWN = 'Shown';\nexport const HIDDEN = 'Hidden';",
      },
      { module: 'a/screen.tsx', name: 'Screen' },
    );

    expect(reached).toContain(bindingNamed({ module: 'a/copy.ts', name: 'SHOWN' }));
    expect(reached).not.toContain(bindingNamed({ module: 'a/copy.ts', name: 'HIDDEN' }));
  });

  it('follows a bare re-export, which names nothing to follow', () => {
    const reached = reachedIn(
      {
        'a/screen.tsx': "import { SHOWN } from './all';\nexport const Screen = SHOWN;",
        'a/all.ts': "export * from './copy';",
        'a/copy.ts': "export const SHOWN = 'Shown';",
      },
      { module: 'a/screen.tsx', name: 'Screen' },
    );

    expect(reached).toContain(bindingNamed({ module: 'a/copy.ts', name: 'SHOWN' }));
  });

  it('takes a module whole where a screen imports it whole', () => {
    const reached = reachedIn(
      {
        'a/screen.tsx': "import * as copy from './copy';\nexport const Screen = copy;",
        'a/copy.ts': "export const SHOWN = 'Shown';\nexport const HIDDEN = 'Hidden';",
      },
      { module: 'a/screen.tsx', name: 'Screen' },
    );

    expect(reached).toContain(bindingNamed({ module: 'a/copy.ts', name: 'SHOWN' }));
    expect(reached).toContain(bindingNamed({ module: 'a/copy.ts', name: 'HIDDEN' }));
  });

  // A property after a dot is an identifier to the parser and can never be a
  // binding, so reading it as one would reach a module nothing on the screen
  // ever names.
  it('reads no name out of a property after a dot', () => {
    const reached = reachedIn(
      {
        // The screen imports `SHOWN` and never draws it: the only `SHOWN` under
        // this declaration is the key of a value it reads off the theme, which
        // is not a binding and can never be one.
        'a/screen.tsx':
          "import { SHOWN } from './copy';\nimport { theme } from './theme';\nexport const Screen = theme.SHOWN;",
        'a/theme.ts': 'export const theme = { SHOWN: 1 };',
        'a/copy.ts': "export const SHOWN = 'Shown';",
      },
      { module: 'a/screen.tsx', name: 'Screen' },
    );

    expect(reached).toContain(bindingNamed({ module: 'a/theme.ts', name: 'theme' }));
    expect(reached).not.toContain(bindingNamed({ module: 'a/copy.ts', name: 'SHOWN' }));
  });

  it('comes back from a cycle rather than going round it', () => {
    const reached = reachedIn(
      {
        'a/one.ts': "import { two } from './two';\nexport const one = two;",
        'a/two.ts': "import { one } from './one';\nexport const two = one;",
      },
      { module: 'a/one.ts', name: 'one' },
    );

    expect(reached).toContain(bindingNamed({ module: 'a/two.ts', name: 'two' }));
  });

  // A type is erased before the bundle is written, so a name imported only as a
  // shape draws nothing and reaching it would let that shape vouch for a line.
  it('reaches nothing through an import of a type alone', () => {
    const reached = reachedIn(
      {
        'a/screen.tsx': "import type { SHOWN } from './copy';\nexport const Screen: SHOWN = 1;",
        'a/copy.ts': "export const SHOWN = 'Shown';",
      },
      { module: 'a/screen.tsx', name: 'Screen' },
    );

    expect(reached).not.toContain(bindingNamed({ module: 'a/copy.ts', name: 'SHOWN' }));
  });

  it('reaches nothing through one specifier taken as a type inside a value import', () => {
    const reached = reachedIn(
      {
        'a/screen.tsx':
          "import { type SHOWN, DRAWN } from './copy';\nexport const Screen: SHOWN = DRAWN;",
        'a/copy.ts': "export const SHOWN = 'Shown';\nexport const DRAWN = 'Drawn';",
      },
      { module: 'a/screen.tsx', name: 'Screen' },
    );

    expect(reached).toContain(bindingNamed({ module: 'a/copy.ts', name: 'DRAWN' }));
    expect(reached).not.toContain(bindingNamed({ module: 'a/copy.ts', name: 'SHOWN' }));
  });

  it('passes nothing on through a re-export of a type alone', () => {
    const reached = reachedIn(
      {
        'a/screen.tsx':
          "import { SHOWN, DRAWN } from './all';\nexport const Screen: SHOWN = DRAWN;",
        'a/all.ts': "export type { SHOWN } from './copy';\nexport { DRAWN } from './copy';",
        'a/copy.ts': "export const SHOWN = 'Shown';\nexport const DRAWN = 'Drawn';",
      },
      { module: 'a/screen.tsx', name: 'Screen' },
    );

    expect(reached).toContain(bindingNamed({ module: 'a/copy.ts', name: 'DRAWN' }));
    expect(reached).not.toContain(bindingNamed({ module: 'a/copy.ts', name: 'SHOWN' }));
  });

  it('passes nothing on through one specifier taken as a type inside a value re-export', () => {
    const reached = reachedIn(
      {
        'a/screen.tsx':
          "import { SHOWN, DRAWN } from './all';\nexport const Screen: SHOWN = DRAWN;",
        'a/all.ts': "export { type SHOWN, DRAWN } from './copy';",
        'a/copy.ts': "export const SHOWN = 'Shown';\nexport const DRAWN = 'Drawn';",
      },
      { module: 'a/screen.tsx', name: 'Screen' },
    );

    expect(reached).toContain(bindingNamed({ module: 'a/copy.ts', name: 'DRAWN' }));
    expect(reached).not.toContain(bindingNamed({ module: 'a/copy.ts', name: 'SHOWN' }));
  });

  it('stops at a package boundary, because a request out of the app names no file here', () => {
    const reached = reachedIn(
      {
        'a/screen.tsx': "import { SHOWN } from '@trellis/domain';\nexport const Screen = SHOWN;",
      },
      { module: 'a/screen.tsx', name: 'Screen' },
    );

    expect([...reached]).toEqual([bindingNamed({ module: 'a/screen.tsx', name: 'Screen' })]);
  });
});

describe('moduleRequested', () => {
  it('puts back the extension the app leaves off', () => {
    const read = tree({ 'a/copy.ts': '' });

    expect(moduleRequested('a/screen.tsx', './copy', read)).toBe('a/copy.ts');
  });

  it('reads a directory as the index inside it', () => {
    const read = tree({ 'a/copy/index.ts': '' });

    expect(moduleRequested('a/screen.tsx', './copy', read)).toBe('a/copy/index.ts');
  });

  it('drops the extension a request written for the published package carries', () => {
    const read = tree({ 'a/copy.ts': '' });

    expect(moduleRequested('a/screen.tsx', './copy.js', read)).toBe('a/copy.ts');
  });

  // The harness runs a bundle with the stand-ins in it, which is how a fixture
  // garden reaches a screen at all; `apps/app/metro.config.js` is the original
  // of this rule.
  it('takes the stand-in beside a module, the way the harness bundles it', () => {
    const read = tree({ 'a/season.ts': '', 'a/season.harness.ts': '' });

    expect(moduleRequested('a/screen.tsx', './season', read)).toBe('a/season.harness.ts');
  });

  it('leaves a request that names its own file alone, which is how a stand-in reaches what it stands in for', () => {
    const read = tree({ 'a/season.ts': '', 'a/season.harness.ts': '' });

    expect(moduleRequested('a/season.harness.ts', './season.ts', read)).toBe('a/season.ts');
  });

  it('answers nothing for a request that leaves the app', () => {
    expect(moduleRequested('a/screen.tsx', 'react-native', tree({}))).toBeNull();
  });

  it('answers nothing where the request lands on no file', () => {
    expect(moduleRequested('a/screen.tsx', './gone', tree({}))).toBeNull();
  });
});

describe('copyByBinding', () => {
  it('keeps the copy of each declaration apart, which is the whole grain', () => {
    const copy = copyByBinding("export const SHOWN = 'Shown';\nexport const HIDDEN = 'Hidden';");

    expect(copy.get('SHOWN')).toEqual(['Shown']);
    expect(copy.get('HIDDEN')).toEqual(['Hidden']);
  });
});

describe('bindingsWriting', () => {
  it('names the declaration that writes the whole of a line', () => {
    const copy = copyByBinding(
      "export const SHOWN = 'Shown';\nexport const LONGER = 'Shown here';",
    );

    expect(bindingsWriting(copy, 'Shown', false)).toEqual(['SHOWN']);
  });

  it('names a declaration holding the line inside a longer piece only where that is asked for', () => {
    const copy = copyByBinding("export const LONGER = 'Shown here';");

    expect(bindingsWriting(copy, 'Shown', false)).toEqual([]);
    expect(bindingsWriting(copy, 'Shown', true)).toEqual(['LONGER']);
  });
});
