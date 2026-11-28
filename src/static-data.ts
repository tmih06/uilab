import { createContext, useContext } from "react";
import type { ComponentDocs } from "@/lib/docs/types";

export type InstallationStaticData = {
  commands: Record<"init" | "add" | "theme" | "manual" | "utils" | "mockRun", string>;
  highlighted: Record<"init" | "add" | "theme" | "manual" | "utils" | "mockRun", string>;
  tokensCss: string;
  tokensHtml: string;
};

export type ComponentStaticData = {
  slug: string;
  docs: ComponentDocs;
  usageHtml: string;
  typesHtml?: string;
};

export type StaticData = {
  stars: number | null;
  /** Build timestamp shared by server HTML and hydration, for stable freshness badges. */
  buildTime?: number;
  installation?: InstallationStaticData;
  component?: ComponentStaticData;
};

export const emptyStaticData: StaticData = { stars: null };

const StaticDataContext = createContext<StaticData>(emptyStaticData);

export const StaticDataProvider = StaticDataContext.Provider;

export function useStaticData() {
  return useContext(StaticDataContext);
}
