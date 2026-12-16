import { definePlugin, defineRule } from "vite-plus/lint/plugins";

const COMPONENT_UTILS = /registry[\\/]component-utils[\\/]component-utils\.ts$/;
const I18N_SOURCE = /registry[\\/]i18n[\\/]i18n\.tsx$/;

const idleCallbackNames = new Set(["requestIdleCallback", "cancelIdleCallback"]);
const svgStyleProps = new Set(["fontSize", "textAnchor", "stopColor", "stopOpacity"]);

function propertyName(node) {
  if (!node) {
    return null;
  }
  if (!node.computed && node.type === "Identifier") {
    return node.name;
  }
  if (node.type === "Literal") {
    return String(node.value);
  }
  return null;
}

function memberPropertyName(node) {
  if (node.property.type === "Literal") {
    return String(node.property.value);
  }
  return node.computed ? null : propertyName(node.property);
}

function objectKeyName(node) {
  if (node.key.type === "Literal") {
    return String(node.key.value);
  }
  return node.computed ? null : propertyName(node.key);
}

function functionReturnsBoolean(node, value) {
  if (
    !node ||
    (node.type !== "ArrowFunctionExpression" && node.type !== "FunctionExpression")
  ) {
    return false;
  }
  if (node.body.type !== "BlockStatement") {
    return node.body.type === "Literal" && node.body.value === value;
  }
  return node.body.body.some(
    (statement) =>
      statement.type === "ReturnStatement" &&
      statement.argument?.type === "Literal" &&
      statement.argument.value === value,
  );
}

function stringValues(node, out = []) {
  if (!node) {
    return out;
  }
  if (node.type === "Literal" && typeof node.value === "string") {
    out.push(node.value);
  } else if (node.type === "TemplateLiteral" && node.expressions.length === 0) {
    out.push(node.quasis.map((quasi) => quasi.value.cooked ?? "").join(""));
  } else if (node.type === "JSXExpressionContainer") {
    stringValues(node.expression, out);
  } else if (node.type === "CallExpression") {
    for (const argument of node.arguments) {
      stringValues(argument, out);
    }
  } else if (node.type === "ConditionalExpression") {
    stringValues(node.consequent, out);
    stringValues(node.alternate, out);
  } else if (node.type === "LogicalExpression") {
    stringValues(node.left, out);
    stringValues(node.right, out);
  }
  return out;
}

function classNamesFromAttribute(attribute) {
  if (!attribute || attribute.type !== "JSXAttribute") {
    return [];
  }
  if (!attribute.value) {
    return [];
  }
  return stringValues(attribute.value)
    .flatMap((value) => value.split(/\s+/))
    .filter(Boolean);
}

function hasKeyAttribute(element) {
  return element.openingElement.attributes.some(
    (attribute) => attribute.type === "JSXAttribute" && attribute.name.name === "key",
  );
}

function nearestMapCallback(node) {
  let current = node.parent;
  let callback = null;
  while (current) {
    if (
      current.type === "ArrowFunctionExpression" ||
      current.type === "FunctionExpression"
    ) {
      callback = current;
    }
    if (
      current.type === "CallExpression" &&
      current.callee.type === "MemberExpression" &&
      memberPropertyName(current.callee) === "map"
    ) {
      return current.arguments[0] === callback ? callback : null;
    }
    current = current.parent;
  }
  return null;
}

function bareIdentifierExpression(node, name) {
  if (!node) {
    return false;
  }
  if (node.type === "Identifier") {
    return node.name === name;
  }
  if (node.type === "ConditionalExpression") {
    return (
      bareIdentifierExpression(node.consequent, name) ||
      bareIdentifierExpression(node.alternate, name)
    );
  }
  if (node.type === "LogicalExpression") {
    return (
      bareIdentifierExpression(node.left, name) ||
      bareIdentifierExpression(node.right, name)
    );
  }
  if (node.type === "TSAsExpression" || node.type === "TSTypeAssertion") {
    return bareIdentifierExpression(node.expression, name);
  }
  return false;
}

function returnsBareIdentifier(callback, name) {
  if (callback.body.type !== "BlockStatement") {
    return bareIdentifierExpression(callback.body, name);
  }
  let found = false;
  const visit = (node, root = false) => {
    if (!node || typeof node !== "object" || found) {
      return;
    }
    if (
      !root &&
      (node.type === "ArrowFunctionExpression" || node.type === "FunctionExpression")
    ) {
      return;
    }
    if (
      node.type === "ReturnStatement" &&
      bareIdentifierExpression(node.argument, name)
    ) {
      found = true;
      return;
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === "parent") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          visit(item);
        }
      } else {
        visit(value);
      }
    }
  };
  visit(callback.body, true);
  return found;
}

function referencesStorage(node, seen = new Set()) {
  if (!node || typeof node !== "object" || seen.has(node)) {
    return false;
  }
  seen.add(node);
  if (
    (node.type === "Identifier" && /^(?:local|session)Storage$/.test(node.name)) ||
    (node.type === "MemberExpression" &&
      /^(?:local|session)Storage$/.test(memberPropertyName(node) ?? ""))
  ) {
    return true;
  }
  for (const [key, value] of Object.entries(node)) {
    if (key === "parent") {
      continue;
    }
    if (Array.isArray(value)) {
      if (value.some((item) => referencesStorage(item, seen))) {
        return true;
      }
    } else if (referencesStorage(value, seen)) {
      return true;
    }
  }
  return false;
}

function isTransitionAll(value) {
  return (
    /(?:^|\s)(?:[^:\s]+:)*transition-all(?:\s|$)/.test(value) ||
    /transition(?:-property)?\s*:\s*all(?:\s|;|$)/.test(value)
  );
}

const phosphorIconWeight = defineRule({
  meta: {
    type: "problem",
    messages: {
      missingWeight:
        "Pass an explicit Phosphor weight (or spread props that include one): fill by default, bold for line glyphs.",
      wrongWeight: "Phosphor icons use weight fill or bold in uilab, not {{weight}}.",
      strokeWidth:
        "Phosphor glyphs are fill-only paths; strokeWidth is inert. Use weight instead.",
    },
  },
  create(context) {
    const icons = new Set();
    return {
      ImportDeclaration(node) {
        if (node.source.value !== "@phosphor-icons/react") {
          return;
        }
        for (const specifier of node.specifiers) {
          if (specifier.type === "ImportSpecifier") {
            icons.add(specifier.local.name);
          }
        }
      },
      JSXOpeningElement(node) {
        if (node.name.type !== "JSXIdentifier" || !icons.has(node.name.name)) {
          return;
        }
        let weight = null;
        let hasSpread = false;
        for (const attribute of node.attributes) {
          if (attribute.type === "JSXSpreadAttribute") {
            hasSpread = true;
            continue;
          }
          const name = attribute.name.name;
          if (name === "strokeWidth") {
            context.report({ node: attribute, messageId: "strokeWidth" });
          }
          if (name === "weight") {
            weight = attribute;
          }
        }
        if (!weight) {
          if (!hasSpread) {
            context.report({ node, messageId: "missingWeight" });
          }
          return;
        }
        const values = stringValues(weight.value);
        for (const value of values) {
          if (value !== "fill" && value !== "bold") {
            context.report({
              node: weight,
              messageId: "wrongWeight",
              data: { weight: value },
            });
          }
        }
      },
    };
  },
});

const noDirectIdleCallback = defineRule({
  meta: {
    type: "problem",
    messages: {
      useScheduleIdle:
        "Use scheduleIdle from @/lib/component-utils; it feature-detects requestIdleCallback and provides the Safari timer fallback.",
    },
  },
  create(context) {
    if (COMPONENT_UTILS.test(context.filename)) {
      return {};
    }
    return {
      CallExpression(node) {
        const callee = node.callee;
        const direct = callee.type === "Identifier" && idleCallbackNames.has(callee.name);
        const onWindow =
          callee.type === "MemberExpression" &&
          callee.object.type === "Identifier" &&
          callee.object.name === "window" &&
          idleCallbackNames.has(memberPropertyName(callee));
        if (direct || onWindow) {
          context.report({ node: callee, messageId: "useScheduleIdle" });
        }
      },
    };
  },
});

const preferUseHydrated = defineRule({
  meta: {
    type: "suggestion",
    messages: {
      preferUseHydrated:
        "Use useHydrated from @/lib/component-utils instead of hand-writing the useSyncExternalStore hydration pair.",
    },
  },
  create(context) {
    if (COMPONENT_UTILS.test(context.filename)) {
      return {};
    }
    return {
      CallExpression(node) {
        if (
          node.callee.type === "Identifier" &&
          node.callee.name === "useSyncExternalStore" &&
          node.arguments.length >= 3 &&
          functionReturnsBoolean(node.arguments[1], true) &&
          functionReturnsBoolean(node.arguments[2], false)
        ) {
          context.report({ node, messageId: "preferUseHydrated" });
        }
      },
    };
  },
});

const noJsxSourceExpression = defineRule({
  meta: {
    type: "problem",
    messages: {
      sourceExpression:
        "This JSX text looks like an unevaluated JavaScript expression. Wrap it in braces to evaluate it, or in quotes to render it literally.",
    },
  },
  create(context) {
    return {
      JSXText(node) {
        const text = node.value.trim();
        if (/(?:\?\.|\?\?)/.test(text)) {
          context.report({ node, messageId: "sourceExpression" });
        }
      },
    };
  },
});

const noSrOnlyTable = defineRule({
  meta: {
    type: "problem",
    messages: {
      wrapTable:
        "Do not put sr-only on <table>; Chrome lets table layout escape the clip. Wrap the table in a pointer-events-none sr-only div and hide its caption separately.",
    },
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (node.name.type !== "JSXIdentifier" || node.name.name !== "table") {
          return;
        }
        const className = node.attributes.find(
          (attribute) =>
            attribute.type === "JSXAttribute" && attribute.name.name === "className",
        );
        const classes = classNamesFromAttribute(className);
        if (classes.some((name) => /^(?:[^:\s]+:)*sr-only$/.test(name))) {
          context.report({ node, messageId: "wrapTable" });
        }
      },
    };
  },
});

const svgPresentationStyle = defineRule({
  meta: {
    type: "problem",
    messages: {
      useStyle:
        "Put SVG {{property}} in the style prop so server-rendered and snapshotted markup keeps the intended painting and text layout.",
    },
  },
  create(context) {
    return {
      JSXAttribute(node) {
        const element = node.parent?.name;
        const intrinsicSvg =
          element?.type === "JSXIdentifier" && /^[a-z]/.test(element.name);
        if (intrinsicSvg && svgStyleProps.has(node.name.name)) {
          context.report({
            node,
            messageId: "useStyle",
            data: { property: node.name.name },
          });
        }
      },
    };
  },
});

const noManualLabelMerge = defineRule({
  meta: {
    type: "problem",
    messages: {
      useLabelHelper:
        "Merge component strings through useLabels in components, or mergeLabels in pure helpers; do not restate the defaults merge by hand.",
    },
  },
  create(context) {
    if (I18N_SOURCE.test(context.filename)) {
      return {};
    }
    return {
      ObjectExpression(node) {
        const spreads = node.properties.filter(
          (property) => property.type === "SpreadElement",
        );
        if (spreads.length < 2) {
          return;
        }
        const first = spreads[0].argument;
        if (
          first.type === "Identifier" &&
          /^(?:defaultLabels|defaults|.*Defaults)$/.test(first.name)
        ) {
          context.report({ node, messageId: "useLabelHelper" });
        }
      },
    };
  },
});

const noStorageInitialState = defineRule({
  meta: {
    type: "problem",
    messages: {
      noStorageInitialState:
        "Do not initialize React state from storage during render; it flashes or mismatches prerendered HTML. Use the pre-paint bootstrap and useSyncExternalStore instead.",
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        if (
          node.callee.type === "Identifier" &&
          node.callee.name === "useState" &&
          node.arguments[0] &&
          referencesStorage(node.arguments[0])
        ) {
          context.report({ node: node.arguments[0], messageId: "noStorageInitialState" });
        }
      },
    };
  },
});

const noTransitionAll = defineRule({
  meta: {
    type: "problem",
    messages: {
      noTransitionAll:
        "Never animate every property. Name the exact transition properties instead of the global all transition.",
    },
  },
  create(context) {
    const check = (node, value) => {
      if (isTransitionAll(value)) {
        context.report({ node, messageId: "noTransitionAll" });
      }
    };
    return {
      Literal(node) {
        if (typeof node.value === "string") {
          check(node, node.value);
        }
      },
      TemplateLiteral(node) {
        if (node.expressions.length === 0) {
          check(node, node.quasis.map((quasi) => quasi.value.cooked ?? "").join(""));
        }
      },
      Property(node) {
        if (
          ["transition", "transitionProperty"].includes(objectKeyName(node) ?? "") &&
          node.value.type === "Literal" &&
          typeof node.value.value === "string" &&
          /^\s*all(?:\s|;|$)/.test(node.value.value)
        ) {
          context.report({ node: node.value, messageId: "noTransitionAll" });
        }
      },
    };
  },
});

const keyedMapVariable = defineRule({
  meta: {
    type: "problem",
    messages: {
      keyedMapVariable:
        "A JSX element assigned inside a map callback can become the returned array item. Give it an explicit key at creation.",
    },
  },
  create(context) {
    return {
      VariableDeclarator(node) {
        if (
          node.init &&
          node.id.type === "Identifier" &&
          (node.init.type === "JSXElement" || node.init.type === "JSXFragment")
        ) {
          const callback = nearestMapCallback(node);
          if (
            callback &&
            returnsBareIdentifier(callback, node.id.name) &&
            (node.init.type === "JSXFragment" || !hasKeyAttribute(node.init))
          ) {
            context.report({ node: node.init, messageId: "keyedMapVariable" });
          }
        }
      },
    };
  },
});

export default definePlugin({
  meta: { name: "uilab" },
  rules: {
    "keyed-map-variable": keyedMapVariable,
    "no-direct-idle-callback": noDirectIdleCallback,
    "no-jsx-source-expression": noJsxSourceExpression,
    "no-manual-label-merge": noManualLabelMerge,
    "no-sr-only-table": noSrOnlyTable,
    "no-storage-initial-state": noStorageInitialState,
    "no-transition-all": noTransitionAll,
    "phosphor-icon-weight": phosphorIconWeight,
    "prefer-use-hydrated": preferUseHydrated,
    "svg-presentation-style": svgPresentationStyle,
  },
});
