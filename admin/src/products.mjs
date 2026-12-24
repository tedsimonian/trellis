const PRODUCTS = [
  { id: 'trellis', name: 'Trellis', permission: 'product.trellis', live: true },
  { id: 'sample-product', name: 'Sample product', permission: 'product.sample', live: false },
];

/**
 * Lists the products a staff role may open.
 *
 * @param permissions - Permission names held by the signed-in staff member
 * @returns Product records that role may switch to
 */
export function productsFor(permissions) {
  return PRODUCTS.filter((product) => permissions.includes(product.permission)).map((product) => ({
    id: product.id,
    name: product.name,
    live: product.live,
  }));
}

export { PRODUCTS };
