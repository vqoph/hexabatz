import type { DocumentEditorAddons } from 'ts-shared';
import type { DocumentSettingsContentWarnings } from './types';

export function shouldWarnMathAddonDisabled(
  editorAddons: DocumentEditorAddons,
  contentWarnings?: DocumentSettingsContentWarnings,
): boolean {
  return Boolean(contentWarnings?.hasMath && !editorAddons.math);
}
