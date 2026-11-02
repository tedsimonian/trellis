// A bundled font is a registry id, not a path: decisions/0068.
declare module '*.ttf' {
  const asset: number;
  export default asset;
}
