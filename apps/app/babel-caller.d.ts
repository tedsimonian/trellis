import '@babel/core';

declare module '@babel/core' {
  interface TransformCaller {
    bundler?: string | undefined;
    platform?: string | undefined;
    engine?: string | undefined;
    isDev?: boolean | undefined;
    isNodeModule?: boolean | undefined;
    supportsReactCompiler?: boolean | undefined;
  }
}
