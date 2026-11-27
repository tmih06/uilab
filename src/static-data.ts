import { createContext, useContext } from "react";

export type InstallationStaticData = {
  commands: Record<"init" | "add" | "theme" | "manual" | "utils" | "mockRun", string>;
  highlighted: Record<"init" | "add" | "theme" | "manual" | "utils" | "mockRun", string>;
  tokensCss: string;
  tokensHtml: string;
};

export type ComponentStaticData = {
  slug: string;
  usage: string;
  usageHtml: string;
  types?: string;
  typesHtml?: string;
};

export type StaticData = {
  stars: number | null;
  installation?: InstallationStaticData;
  component?: ComponentStaticData;
};

export const emptyStaticData: StaticData = { stars: null };

const StaticDataContext = createContext<StaticData>(emptyStaticData);

export const StaticDataProvider = StaticDataContext.Provider;

export function useStaticData() {
  return useContext(StaticDataContext);
}
