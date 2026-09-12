import { fireEvent, type screen } from '@testing-library/react-native';

/**
 * Reading a drawn element, for the tests that mount a component.
 *
 * Every one of them asks the same question of the renderer: what style did this
 * element actually come out with. React Native accepts a style as an object, as
 * an array, or as an array of arrays with a falsy entry where a conditional
 * style did not apply, and it flattens the lot at draw time. A test that reads
 * `props.style` without doing the same sees a colour two levels down as a colour
 * that is not there, which is how a drawn test passes on a component that draws
 * the wrong thing.
 */

/** An element of the rendered tree, as the renderer hands it back. */
export type Drawn = ReturnType<typeof screen.getByLabelText>;

/**
 * Folds one style, or a nest of them, into a single object.
 *
 * @param node - A style, an array of them, or something that is neither.
 * @param into - The object being folded into.
 */
function flattenStyle(node: unknown, into: Record<string, unknown>): void {
  if (Array.isArray(node)) {
    for (const part of node) flattenStyle(part, into);
    return;
  }
  if (node === null || typeof node !== 'object') return;
  Object.assign(into, node);
}

/**
 * One style prop, folded the way the renderer would fold it.
 *
 * `style` is the common one and `styleOf` is the way to it. This is for the
 * others: a `ScrollView` puts the padding a reader sees on
 * `contentContainerStyle`, and that prop accepts the same nest of arrays and
 * conditionals.
 *
 * @param style - Whatever was passed for that prop.
 * @returns The flattened style.
 */
export function flatten(style: unknown): Record<string, unknown> {
  const flat: Record<string, unknown> = {};
  flattenStyle(style, flat);
  return flat;
}

/**
 * Every style a component put on one element.
 *
 * @param element - The drawn element to read.
 * @returns The flattened style, as the renderer would resolve it.
 */
export function styleOf(element: Drawn): Record<string, unknown> {
  return flatten(element.props['style']);
}

/**
 * One element of the drawn tree, where the query could have found nothing.
 *
 * A parent or a child is typed as possibly absent and possibly a bare string,
 * and neither is a case a test wants to carry: a missing element is the failure
 * itself, and it should say which one it was rather than fail on a style read
 * two lines later.
 *
 * @param node - Whatever the query returned.
 * @param what - The element being looked for, named for the message.
 * @returns That element.
 * @throws {Error} When nothing was drawn there.
 */
export function drawn(node: Drawn | string | null | undefined, what: string): Drawn {
  if (node === null || node === undefined || typeof node === 'string') {
    throw new Error(`Nothing was drawn where the ${what} goes.`);
  }
  return node;
}

/**
 * How many drawn marks stand inside one element.
 *
 * A chevron and a tick are both one `Svg`, and which of the two an element
 * carries is the claim each test names for itself. This counts them, so an
 * element that carries neither can be told from one that carries either.
 *
 * @param root - The element to look under.
 * @returns How many marks were drawn inside it.
 */
export function marksUnder(root: Drawn): number {
  let found = 0;
  for (const child of root.children) {
    if (typeof child === 'string') continue;
    found += child.type === 'Svg' ? 1 : marksUnder(child);
  }
  return found;
}

/**
 * A touch that has landed but not lifted, which is the pressed state.
 *
 * React Native decides that state inside `Pressability`, off the responder
 * events the platform sends, and nothing about it is reachable from the
 * `onPress` a control declares. So the test sends the grant the platform would
 * send: the control's own style function is then called with `pressed` true, and
 * the drawn style is the one a finger would actually produce.
 *
 * The event is filled out because `Pressability` reads it. `persist` is React's
 * pooled-event method, which the synthetic object has to carry, and `measure`
 * is what the responder asks the target for.
 *
 * @param element - The control being held down.
 */
export async function holdDown(element: Drawn): Promise<void> {
  await fireEvent(element, 'responderGrant', {
    currentTarget: { measure: () => undefined },
    nativeEvent: {
      changedTouches: [],
      identifier: 1,
      locationX: 0,
      locationY: 0,
      pageX: 0,
      pageY: 0,
      target: 1,
      timestamp: 0,
      touches: [],
    },
    persist: () => undefined,
  });
}
