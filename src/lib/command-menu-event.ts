/** Window event that opens the site command menu from anywhere on the page. */
export const OPEN_COMMAND_MENU_EVENT = "uilab:open-command-menu";

/** Ask the site header's command menu to open (no-op when none is mounted). */
export function openCommandMenu() {
  window.dispatchEvent(new CustomEvent(OPEN_COMMAND_MENU_EVENT));
}
