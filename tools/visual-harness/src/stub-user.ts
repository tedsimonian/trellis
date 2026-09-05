/**
 * Who the harness's stub session says is signed in.
 *
 * One declaration, because two halves of this package read it and they have to
 * agree: `app-web.ts` writes it into the session it seeds, and `surfaces.ts`
 * names the address as a step, because the You tab's account row is named by
 * the gardener's own address since 6 September 2026. A second copy of the
 * address would be a step that presses nothing, and the failure it produced
 * would be a ten-minute wait rather than a sentence.
 *
 * Obviously not a person, on purpose: `.invalid` is the reserved top-level
 * domain RFC 2606 sets aside for exactly this, so nothing here can ever be a
 * real address.
 */
export const STUB_USER = {
  id: '00000000-0000-4000-8000-000000000000',
  email: 'harness@trellis.invalid',
  name: 'Visual harness',
} as const;
