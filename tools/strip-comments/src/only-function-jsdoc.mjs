const DIRECTIVE =
  /^\s*(?:eslint-(?:disable(?:-next-line|-line)?|enable)(?:\s|$)|prettier-ignore\s*$|@ts-expect-error\b[\s:-]*\S)/u;

const TRIPLE_SLASH_REFERENCE = /^\/\s*<reference\s/u;

const LICENSE = /\b(?:license|licence|copyright|SPDX-License-Identifier)\b/iu;

const JSDOC_OPENING = /^\*(?!\*)/u;

const FUNCTION_VALUE = new Set(['ArrowFunctionExpression', 'FunctionExpression']);

const MODULE_LEVEL = new Set([
  'Program',
  'ExportNamedDeclaration',
  'ExportDefaultDeclaration',
  'ClassDeclaration',
  'ClassBody',
  'TSInterfaceDeclaration',
  'TSInterfaceBody',
  'TSTypeAliasDeclaration',
  'TSTypeLiteral',
  'TSModuleDeclaration',
  'TSModuleBlock',
]);

const FUNCTION_DECLARATIONS = [
  'FunctionDeclaration',
  'TSDeclareFunction',
  'MethodDefinition',
  'TSAbstractMethodDefinition',
  'TSMethodSignature',
  'VariableDeclaration',
  'PropertyDefinition',
].join(', ');

const holdsAFunction = (value) => FUNCTION_VALUE.has(value?.type);

const declaresAFunction = (node) => {
  if (node.type === 'VariableDeclaration') {
    return node.declarations.length === 1 && holdsAFunction(node.declarations[0].init);
  }
  if (node.type === 'PropertyDefinition') return holdsAFunction(node.value);
  return true;
};

const documentedNode = (node) => (node.parent.type.startsWith('Export') ? node.parent : node);

const isJsdocBlock = (comment) => comment?.type === 'Block' && JSDOC_OPENING.test(comment.value);

const isToolDirective = (comment) =>
  DIRECTIVE.test(comment.value) ||
  (comment.type === 'Line' && TRIPLE_SLASH_REFERENCE.test(comment.value));

export const onlyFunctionJsdoc = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      comment: 'Only a JSDoc block on a function, or a tool directive, may be a comment.',
    },
  },
  create(context) {
    const { sourceCode } = context;
    const attached = new Set();
    const isModuleLevel = (node) =>
      sourceCode.getAncestors(node).every((ancestor) => MODULE_LEVEL.has(ancestor.type));
    const isLicenseHeader = (comment) =>
      comment.type === 'Block' &&
      sourceCode.getTokenBefore(comment, { includeComments: true }) === null &&
      LICENSE.test(comment.value);
    const isAllowed = (comment) =>
      comment.type === 'Shebang' ||
      attached.has(comment) ||
      isToolDirective(comment) ||
      isLicenseHeader(comment);
    return {
      [FUNCTION_DECLARATIONS](node) {
        if (!declaresAFunction(node) || !isModuleLevel(node)) return;
        const leading = sourceCode.getCommentsBefore(documentedNode(node)).at(-1);
        if (isJsdocBlock(leading)) attached.add(leading);
      },
      'Program:exit'() {
        for (const comment of sourceCode.getAllComments()) {
          if (!isAllowed(comment)) context.report({ loc: comment.loc, messageId: 'comment' });
        }
      },
    };
  },
};
