import ts from 'typescript';

const SCREEN_TAG = 'Screen';

const NAME_ATTRIBUTE = 'name';

function unwrapped(initializer: ts.JsxAttributeValue | undefined): ts.Node | undefined {
  return initializer !== undefined && ts.isJsxExpression(initializer)
    ? initializer.expression
    : initializer;
}

function literalText(initializer: ts.JsxAttributeValue | undefined): string | null {
  const value = unwrapped(initializer);
  return value !== undefined && ts.isStringLiteralLike(value) ? value.text : null;
}

function screenTag(element: ts.JsxOpeningLikeElement): ts.PropertyAccessExpression | null {
  const tag = element.tagName;
  return ts.isPropertyAccessExpression(tag) && tag.name.text === SCREEN_TAG ? tag : null;
}

function nameAttribute(element: ts.JsxOpeningLikeElement): ts.JsxAttribute | undefined {
  return element.attributes.properties.find(
    (property): property is ts.JsxAttribute =>
      ts.isJsxAttribute(property) &&
      ts.isIdentifier(property.name) &&
      property.name.text === NAME_ATTRIBUTE,
  );
}

/** Returns the route a `<Navigator.Screen name="Route">` element declares, as `Navigator_Route`, or null for any other element. */
function screenRoute(element: ts.JsxOpeningLikeElement, fileName: string): string | null {
  const tag = screenTag(element);
  if (tag === null) return null;
  const navigator = tag.expression.getText();
  const name = literalText(nameAttribute(element)?.initializer);
  if (name === null)
    throw new Error(
      `${fileName}: a ${navigator}.Screen has a name the feature map check cannot read. Give it a string literal.`,
    );
  return `${navigator}_${name}`;
}

/** Lists the navigation routes a source file declares, each as `Navigator_Route`. */
export function routesIn(fileName: string, source: string): readonly string[] {
  const file = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const routes: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const route = screenRoute(node, fileName);
      if (route !== null) routes.push(route);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return routes;
}
