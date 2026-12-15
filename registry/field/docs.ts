import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { Field, fieldClasses, FieldTrigger } from "@/components/ui/field";

// Around any control: spread the ids on it.
<Field label="Agent name" error={nameError}>
  {(ids) => <input {...ids} className={fieldClasses()} />}
</Field>

// A button shaped like a field, for a select, date or search that opens something.
<FieldTrigger icon={<CalendarBlank weight="fill" />} empty>
  Pick a date
</FieldTrigger>`,
  props: [
    {
      name: "Field.label",
      type: "ReactNode",
      description: "Visible label, linked to the control.",
    },
    {
      name: "Field.description",
      type: "ReactNode",
      description: "Help text, linked with aria-describedby.",
    },
    {
      name: "Field.error",
      type: "ReactNode",
      description: "Error text; marks the control invalid.",
    },
    {
      name: "Field.children",
      type: "(ids: FieldIds) => ReactNode",
      required: true,
      description: "Renders the control. Spread the ids on it.",
    },
    {
      name: "fieldClasses",
      type: '(options?: { size?: "sm" | "md"; multiline?: boolean }) => string',
      description: "The field look, for an input, textarea or any other element.",
    },
    {
      name: "FieldTrigger",
      type: "<button> & { size, icon, trailing, empty, labelClassName }",
      description: "Field-shaped button with a leading glyph and an end slot.",
    },
  ],
};
