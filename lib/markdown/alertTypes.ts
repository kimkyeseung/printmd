/** Kinds of GitHub-style alerts (`> [!NOTE]` …), shared by the parser and the styles. */
export const ALERT_TYPES = ['note', 'tip', 'important', 'warning', 'caution'] as const;
export type AlertType = (typeof ALERT_TYPES)[number];

/** The style-panel element holding each kind's own colours. */
export const ALERT_ELEMENTS = {
  note: 'alertNote',
  tip: 'alertTip',
  important: 'alertImportant',
  warning: 'alertWarning',
  caution: 'alertCaution',
} as const satisfies Record<AlertType, string>;

export type AlertElement = (typeof ALERT_ELEMENTS)[AlertType];

export function isAlertElement(element: string): element is AlertElement {
  return (Object.values(ALERT_ELEMENTS) as string[]).includes(element);
}
