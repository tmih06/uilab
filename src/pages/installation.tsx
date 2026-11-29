import { CodeBlock } from "@/components/docs/code-block";
import { DocsPage, DocsSection } from "@/components/site/docs-page";
import { installationDescription, JsonLd, pageSchemaNodes } from "@/lib/seo";
import { useStaticData } from "@/src/static-data";

const toc = [
  { id: "requirements", title: "Requirements" },
  { id: "shadcn", title: "Initialize shadcn" },
  { id: "add", title: "Add a component" },
  { id: "tokens", title: "Theme tokens" },
  { id: "manual", title: "Manual setup" },
  { id: "motion", title: "Motion" },
];

const structured = pageSchemaNodes({
  path: "/docs/installation",
  type: "TechArticle",
  name: "Installation",
  description: installationDescription,
  breadcrumbs: [
    { name: "Home", path: "/" },
    { name: "Components", path: "/components" },
    { name: "Installation", path: "/docs/installation" },
  ],
});

export function InstallationPage() {
  const data = useStaticData().installation;
  if (!data) {
    throw new Error("Missing installation page data");
  }
  const { commands, highlighted, tokensCss, tokensHtml } = data;

  return (
    <>
      <JsonLd data={structured} />
      <DocsPage
        eyebrow="Notes"
        title="Installation"
        description={installationDescription}
        breadcrumbs={[
          { href: "/", name: "Home" },
          { href: "/components", name: "Components" },
          { href: "/docs/installation", name: "Installation" },
        ]}
        toc={toc}
        prev={{ href: "/components", name: "Introduction" }}
      >
        <DocsSection id="requirements" title="Requirements">
          <p className="text-sm leading-6 text-muted-foreground">
            React 19, Tailwind CSS v4 and TypeScript. Works anywhere the shadcn CLI does —
            Next.js, Vite, React Router, TanStack Start.
          </p>
        </DocsSection>
        <DocsSection
          id="shadcn"
          title="Initialize shadcn"
          description="Skip this if the project already has a components.json."
        >
          <CodeBlock lang="bash" code={commands.init} html={highlighted.init} />
        </DocsSection>
        <DocsSection
          id="add"
          title="Add a component"
          description="Each component pulls in its npm dependencies, the cn helper and the theme tokens. Declare @layer ui-sdk before your Tailwind import once; the shadcn CSS merger cannot safely insert that ordering-sensitive line itself."
        >
          <CodeBlock lang="bash" code={commands.add} html={highlighted.add} />
        </DocsSection>
        <DocsSection
          id="tokens"
          title="Theme tokens"
          description={
            <>
              Components use the project&apos;s existing{" "}
              <code className="font-mono">background</code>,{" "}
              <code className="font-mono">foreground</code> and{" "}
              <code className="font-mono">muted-foreground</code>, plus a few additive
              tokens. They install automatically; to add them on their own:
            </>
          }
        >
          <CodeBlock lang="bash" code={commands.theme} html={highlighted.theme} />
        </DocsSection>
        <DocsSection
          id="manual"
          title="Manual setup"
          description="Not using the CLI? Install the dependencies, add the tokens to the global CSS, declare @layer ui-sdk before the Tailwind import, and create the cn helper."
        >
          <div className="flex flex-col gap-4">
            <CodeBlock lang="bash" code={commands.manual} html={highlighted.manual} />
            <CodeBlock
              lang="css"
              title="src/globals.css"
              code={tokensCss}
              html={tokensHtml}
            />
            <CodeBlock
              lang="ts"
              title="lib/utils.ts"
              code={commands.utils}
              html={highlighted.utils}
            />
          </div>
        </DocsSection>
        <DocsSection
          id="motion"
          title="Motion"
          description='Animations use motion (formerly Framer Motion) with spring physics. Every component wraps itself in MotionConfig reducedMotion="user", so transforms and layout animations turn off when the OS asks for reduced motion — opacity changes stay so state is still visible.'
        >
          <CodeBlock lang="bash" code={commands.mockRun} html={highlighted.mockRun} />
        </DocsSection>
      </DocsPage>
    </>
  );
}
