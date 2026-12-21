// The Space shortcut on Record and Impromptu (components/record/use-space-shortcut.ts): whether a key press
// should start or stop recording. Pure, so the tests can check every case.
// Space normally scrolls the page and presses whatever button has focus, so the shortcut only acts when
// focus is NOT on something Space already does something for (buttons, links, form fields, sliders,
// switches, the audio player...), and never while a popup is open or a key is held down.
export type KeyInfo = {
  key: string;
  repeat: boolean;
  modifier: boolean;      // Ctrl, Alt, Shift or Meta held
  tag: string;            // tag name of the focused element, e.g. "BUTTON" ("BODY" when nothing is focused)
  role: string | null;    // its role attribute
  editable: boolean;      // contenteditable
  dialogOpen: boolean;
};

const OWN_SPACE = new Set(["BUTTON", "A", "INPUT", "TEXTAREA", "SELECT", "AUDIO", "VIDEO", "SUMMARY", "OPTION", "DETAILS"]);
const OWN_SPACE_ROLES = new Set(["button", "link", "checkbox", "radio", "switch", "slider", "spinbutton", "tab", "menuitem",
  "menuitemcheckbox", "menuitemradio", "option", "combobox", "textbox", "searchbox", "listbox", "treeitem", "gridcell"]);

export function isSpaceShortcut(k: KeyInfo): boolean {
  if (k.key !== " " || k.repeat || k.modifier || k.dialogOpen || k.editable) return false;
  if (OWN_SPACE.has(k.tag.toUpperCase())) return false;
  if (k.role && OWN_SPACE_ROLES.has(k.role)) return false;
  return true;
}

export const SPACE_KEY = "l2s-space-shortcut"; // "off" when turned off; on by default
