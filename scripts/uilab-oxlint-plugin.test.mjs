import { describe, test } from "vite-plus/test";
import { RuleTester } from "vite-plus/lint/plugins-dev";
import plugin from "./uilab-oxlint-plugin.mjs";

RuleTester.describe = describe;
RuleTester.it = test;

const tester = new RuleTester({
  languageOptions: {
    sourceType: "module",
    parserOptions: { lang: "tsx" },
  },
});

const rules = plugin.rules;

tester.run("no-jsx-source-expression", rules["no-jsx-source-expression"], {
  valid: [
    "export const A = () => <span>{selected?.label ?? value}</span>",
    'export const A = () => <span>{"selected?.label ?? value"}</span>',
  ],
  invalid: [
    {
      code: "export const A = () => <span>selected?.label ?? value</span>",
      errors: 1,
    },
  ],
});

tester.run("phosphor-icon-weight", rules["phosphor-icon-weight"], {
  valid: [
    'import { Check } from "@phosphor-icons/react"; export const A = () => <Check weight="bold" />',
    'import { Check } from "@phosphor-icons/react"; export const A = () => <Check {...props} />',
  ],
  invalid: [
    {
      code: 'import { Check } from "@phosphor-icons/react"; export const A = () => <Check />',
      errors: 1,
    },
    {
      code: 'import { Check } from "@phosphor-icons/react"; export const A = () => <Check weight="regular" />',
      errors: 1,
    },
    {
      code: 'import { Check } from "@phosphor-icons/react"; export const A = () => <Check weight="bold" strokeWidth={3} />',
      errors: 1,
    },
  ],
});

tester.run("no-sr-only-table", rules["no-sr-only-table"], {
  valid: [
    'export const A = () => <div className="pointer-events-none sr-only"><table /></div>',
    'export const A = () => <table className="min-w-full" />',
  ],
  invalid: [
    { code: 'export const A = () => <table className="sr-only" />', errors: 1 },
    {
      code: 'export const A = () => <table className={cn("w-full", "sr-only")} />',
      errors: 1,
    },
  ],
});

tester.run("svg-presentation-style", rules["svg-presentation-style"], {
  valid: [
    'export const A = () => <svg><text style={{ fontSize: 10, textAnchor: "end" }}>x</text></svg>',
    'export const A = () => <Field fontSize="10" />',
  ],
  invalid: [
    {
      code: 'export const A = () => <svg><text fontSize="10" textAnchor="end">x</text></svg>',
      errors: 2,
    },
    {
      code: 'export const A = () => <svg><stop stopColor="red" stopOpacity={0.2} /></svg>',
      errors: 2,
    },
  ],
});

tester.run("prefer-use-hydrated", rules["prefer-use-hydrated"], {
  valid: ["useSyncExternalStore(subscribe, read, () => null)", "useHydrated()"],
  invalid: [
    {
      code: "useSyncExternalStore(neverSubscribe, () => true, () => false)",
      errors: 1,
    },
  ],
});

tester.run("no-direct-idle-callback", rules["no-direct-idle-callback"], {
  valid: ["scheduleIdle(work)", "setTimeout(work, 200)"],
  invalid: [
    { code: "window.requestIdleCallback(work)", errors: 1 },
    { code: "cancelIdleCallback(id)", errors: 1 },
  ],
});

tester.run("no-manual-label-merge", rules["no-manual-label-merge"], {
  valid: [
    "const labels = useLabels('x', defaultLabels, overrides)",
    "const labels = mergeLabels(defaultLabels, overrides)",
  ],
  invalid: [
    {
      code: "const labels = { ...defaultLabels, ...overrides }",
      errors: 1,
    },
  ],
});

tester.run("no-storage-initial-state", rules["no-storage-initial-state"], {
  valid: [
    "useState('closed')",
    "useSyncExternalStore(neverSubscribe, readStored, () => null)",
  ],
  invalid: [
    {
      code: "useState(() => window.localStorage.getItem('open'))",
      errors: 1,
    },
    {
      code: "useState(localStorage.getItem('open'))",
      errors: 1,
    },
  ],
});

tester.run("no-transition-all", rules["no-transition-all"], {
  valid: [
    'export const A = () => <div className="transition-[opacity,transform]" />',
    'const style = { transition: "opacity 100ms" }',
  ],
  invalid: [
    {
      code: 'export const A = () => <div className="transition-all" />',
      errors: 1,
    },
    {
      code: 'export const A = () => <div className="hover:transition-all" />',
      errors: 1,
    },
    {
      code: 'const style = { transition: "all 100ms" }',
      errors: 1,
    },
  ],
});

tester.run("keyed-map-variable", rules["keyed-map-variable"], {
  valid: [
    "items.map((item) => { const el = <span key={item}>{item}</span>; return item ? el : <em key={item}>{el}</em>; })",
    "items.map((item) => { const content = <>{item}</>; return <div key={item}>{content}</div>; })",
  ],
  invalid: [
    {
      code: "items.map((item) => { const el = <span>{item}</span>; return item ? el : <em key={item}>{el}</em>; })",
      errors: 1,
    },
  ],
});
