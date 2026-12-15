import { createContext, useContext } from "react";

export type DocsChromeState = {
  /** Docs sidebar visibility. Component pages start with it collapsed. */
  sidebarOpen: boolean;
  toggleSidebar: () => void;
};

export const DocsChromeContext = createContext<DocsChromeState>({
  sidebarOpen: true,
  toggleSidebar: () => {},
});

/** Chrome state owned by DocsLayout; the defaults keep other pages sane. */
export function useDocsChrome() {
  return useContext(DocsChromeContext);
}
