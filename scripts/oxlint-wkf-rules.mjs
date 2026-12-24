// Custom oxlint rules for the Biome checks that oxlint 1.89.0 has no rule for. oxlint loads this file through
// jsPlugins, so each rule runs on oxlint's own parse: a regex literal, a string, or JSX text cannot hide the code after it.

/**
 * @typedef {{ type: "Identifier", name?: string }} Identifier
 * @typedef {{ type: "MemberExpression", object?: Identifier }} MemberExpression
 * @typedef {{ type: "NewExpression", arguments: unknown[], callee: Identifier | MemberExpression }} NewExpression
 * @typedef {{ type: "CallExpression", callee: Identifier | MemberExpression }} CallExpression
 * @typedef {{ id: { type: string, typeAnnotation?: unknown }, init?: unknown }} Declarator
 * @typedef {{ type: "VariableDeclaration", kind: string, declare?: boolean, declarations: Declarator[] }} VariableDeclaration
 * @typedef {{ report: (diagnostic: { message: string, node: unknown }) => void }} RuleContext
 */

const TEST_CALLEES = new Set(["describe", "it", "test"]);

/**
 * @param {Identifier | MemberExpression} callee
 * @returns {boolean} True for describe, it or test, or for a member of one of them, such as test.describe.
 */
function isTestCallee(callee) {
  if (callee.type === "Identifier") {
    return TEST_CALLEES.has(callee.name ?? "");
  }
  return callee.object?.type === "Identifier" && TEST_CALLEES.has(callee.object.name ?? "");
}

const noClockNewDate = {
  /**
   * @param {RuleContext} context
   * @returns {Record<string, (...args: never[]) => void>}
   */
  create(context) {
    return {
      /** @param {NewExpression} node */
      NewExpression(node) {
        if (node.callee.type === "Identifier" && node.callee.name === "Date" && node.arguments.length === 0) {
          context.report({ message: "new Date() with no arguments reads the real clock; pass a fixed time.", node });
        }
      },
    };
  },
};

const noExportsInTest = {
  /**
   * @param {RuleContext} context
   * @returns {Record<string, (...args: never[]) => void>}
   */
  create(context) {
    let declaresTests = false;
    /** @type {unknown[]} */
    const exported = [];
    /** @param {unknown} node */
    const collect = (node) => {
      exported.push(node);
    };
    return {
      /** @param {CallExpression} node */
      CallExpression(node) {
        if (isTestCallee(node.callee)) {
          declaresTests = true;
        }
      },
      ExportAllDeclaration: collect,
      ExportDefaultDeclaration: collect,
      ExportNamedDeclaration: collect,
      "Program:exit"() {
        if (declaresTests) {
          for (const node of exported) {
            context.report({
              message: "A file that declares tests exports nothing; move the export to a helper.",
              node,
            });
          }
        }
      },
    };
  },
};

const noImplicitAnyLet = {
  /**
   * @param {RuleContext} context
   * @returns {Record<string, (...args: never[]) => void>}
   */
  create(context) {
    // A for-of or for-in head takes its type from the loop, so it is not an implicit any.
    /** @type {Set<unknown>} */
    const loopHeads = new Set();
    return {
      /** @param {{ left: unknown }} node */
      ForInStatement(node) {
        loopHeads.add(node.left);
      },
      /** @param {{ left: unknown }} node */
      ForOfStatement(node) {
        loopHeads.add(node.left);
      },
      /** @param {VariableDeclaration} node */
      VariableDeclaration(node) {
        if (node.kind !== "let" || node.declare === true || loopHeads.has(node)) {
          return;
        }
        for (const declarator of node.declarations) {
          if (!declarator.init && declarator.id.type === "Identifier" && !declarator.id.typeAnnotation) {
            context.report({
              message: "A let with no type and no initializer is an implicit any; add a type.",
              node: declarator,
            });
          }
        }
      },
    };
  },
};

const plugin = {
  meta: { name: "wkf" },
  rules: {
    "no-clock-new-date": noClockNewDate,
    "no-exports-in-test": noExportsInTest,
    "no-implicit-any-let": noImplicitAnyLet,
  },
};

export default plugin;
