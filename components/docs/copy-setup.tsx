"use client";

import { useEffect, useState } from "react";
import type { ComponentDocs } from "@/lib/docs/types";
import { siteConfig } from "@/lib/site";
import { CopyButton } from "@/components/ui/action-button";
import { InstallBlock } from "./install-block";

// One chunk per component, so a preview fetches only its own docs.
const docs = import.meta.glob<{ docs: ComponentDocs }>("../../registry/*/docs.ts");

/** The install command for each package manager, and the usage code to paste. */
export function CopySetup({ slug }: { slug: string }) {
  const [usage, setUsage] = useState<string>();

  // Fetched ahead of the click: the clipboard has to be written during it.
  useEffect(() => {
    let wanted = true;
    void docs[`../../registry/${slug}/docs.ts`]?.().then(
      (module) => {
        if (wanted) {
          setUsage(module.docs.usage);
        }
      },
      () => undefined,
    );
    return () => {
      wanted = false;
    };
  }, [slug]);

  return (
    <InstallBlock
      wrap
      // The column is already a surface, so the block needs no frame of its own.
      className="bg-transparent p-0"
      url={`${siteConfig.url}/r/${slug}.json`}
      aside={usage && <CopyButton label="Usage" value={usage} />}
    />
  );
}
