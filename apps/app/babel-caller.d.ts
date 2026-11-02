import '@babel/core';

// The caller fields Expo reads, which `@types/babel__core` does not declare: decisions/0068.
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
