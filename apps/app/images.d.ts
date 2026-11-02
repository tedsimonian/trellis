// A bundled image is a registry id, not a path: decisions/0068.
declare module '*.png' {
  const asset: number;
  export default asset;
}
