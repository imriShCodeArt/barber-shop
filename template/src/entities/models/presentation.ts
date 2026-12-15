export const UI_TEMPLATES = [
  'solo-practice',
  'team-studio',
  'front-desk',
] as const;

export type UiTemplateId = (typeof UI_TEMPLATES)[number];

export type PresentationRecord = {
  template: UiTemplateId | null;
  chooseOnNextSignIn: boolean;
};

export function isUiTemplateId(value: unknown): value is UiTemplateId {
  return (
    typeof value === 'string' &&
    (UI_TEMPLATES as readonly string[]).includes(value)
  );
}
