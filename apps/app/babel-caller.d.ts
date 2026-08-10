import '@babel/core';

/**
 * The Babel caller fields Expo reads, which `@types/babel__core` does not
 * declare.
 *
 * `TransformCaller` there lists only the four `supports*` flags Babel itself
 * defines, and its own comment says to augment the module when a toolchain adds
 * more. Expo adds these: `babel-preset-expo` reads every one of them off the
 * caller to decide which transforms a bundle gets, and `react-compiler.test.ts`
 * has to set them to reproduce what Metro passes.
 *
 * Only the fields that test needs are declared. Adding one means the test reads
 * it, not that Expo happens to support it.
 */
declare module '@babel/core' {
  interface TransformCaller {
    /** Which bundler is asking. `metro` for a device bundle. */
    bundler?: string | undefined;
    /** The platform being bundled for, which decides the engine preset. */
    platform?: string | undefined;
    /** The JavaScript engine, which is `hermes` on both platforms this app ships to. */
    engine?: string | undefined;
    /** Whether this is a development bundle, which decides the compiler's panic threshold. */
    isDev?: boolean | undefined;
    /** Whether the file is in `node_modules`, which the React Compiler is never run on. */
    isNodeModule?: boolean | undefined;
    /** Expo's own switch for the React Compiler, derived from `experiments.reactCompiler`. */
    supportsReactCompiler?: boolean | undefined;
  }
}
