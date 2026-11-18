export interface RpcAnswer {
  readonly error: { readonly message: string } | null;
}

export interface MintingRpcAnswer extends RpcAnswer {
  readonly data: unknown;
}
