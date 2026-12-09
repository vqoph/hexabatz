import { Extension } from '@tiptap/core';
import { Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state';
import type { TypographyLocale } from 'ts-shared';
import {
  applyTypographyNearSelection,
  applyTypographyToTransaction,
  transactionNeedsFullTypographyPass,
} from './documentTypographyApply';

export { applyTypographyToTransaction } from './documentTypographyApply';

export const documentTypographyPluginKey = new PluginKey<TypographyLocale>('documentTypography');

const APPLIED_META = 'documentTypographyApplied';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    documentTypography: {
      setTypographyLocale: (locale: TypographyLocale) => ReturnType;
      applyDocumentTypography: () => ReturnType;
    };
  }
}

type LocaleMeta = { locale: TypographyLocale };

function withAppliedMeta(tr: Transaction): Transaction {
  tr.setMeta(APPLIED_META, true);
  tr.setMeta('addToHistory', false);
  return tr;
}

/**
 * Visual-only editorial typography (nbsp, guillemets / curly quotes).
 * Serialized markdown is stripped back to ASCII in useDocumentTipTap.
 */
export const DocumentTypography = Extension.create<{
  locale: TypographyLocale;
}>({
  name: 'documentTypography',

  addOptions() {
    return { locale: 'en' };
  },

  addCommands() {
    return {
      setTypographyLocale:
        (locale) =>
        ({ state, dispatch }) => {
          if (!dispatch) return true;
          const tr = state.tr.setMeta(documentTypographyPluginKey, {
            locale,
          } satisfies LocaleMeta);
          tr.setMeta('addToHistory', false);
          dispatch(tr);
          return true;
        },
      applyDocumentTypography:
        () =>
        ({ state, dispatch }) => {
          const locale = documentTypographyPluginKey.getState(state) ?? this.options.locale;
          if (!dispatch) return true;
          const tr = state.tr;
          if (!applyTypographyToTransaction(tr, locale)) return true;
          dispatch(withAppliedMeta(tr));
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    const initialLocale = this.options.locale;
    return [
      new Plugin<TypographyLocale>({
        key: documentTypographyPluginKey,
        state: {
          init(): TypographyLocale {
            return initialLocale;
          },
          apply(
            tr: Transaction,
            value: TypographyLocale,
            _old: EditorState,
            _next: EditorState,
          ): TypographyLocale {
            const meta = tr.getMeta(documentTypographyPluginKey) as LocaleMeta | undefined;
            return meta?.locale ?? value;
          },
        },
        appendTransaction(transactions, _oldState, newState) {
          if (transactions.some((tr) => tr.getMeta(APPLIED_META))) {
            return null;
          }
          const localeChanged = transactions.some((tr) => {
            const meta = tr.getMeta(documentTypographyPluginKey) as LocaleMeta | undefined;
            return Boolean(meta?.locale);
          });
          const docChanged = transactions.some((tr) => tr.docChanged);
          if (!docChanged && !localeChanged) return null;
          const locale = documentTypographyPluginKey.getState(newState) ?? initialLocale;
          const tr = newState.tr;
          const useFullPass = localeChanged || transactionNeedsFullTypographyPass(transactions);
          const changed = useFullPass
            ? applyTypographyToTransaction(tr, locale)
            : applyTypographyNearSelection(tr, locale, newState.selection.anchor);
          if (!changed) return null;
          return withAppliedMeta(tr);
        },
      }),
    ];
  },
});
