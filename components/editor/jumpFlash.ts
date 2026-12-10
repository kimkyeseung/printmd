import { StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view';

/**
 * A short highlight on the line the editor just jumped to from the preview,
 * so the eye finds it after the scroll. The animation lives in
 * styles/editor.css (.cm-jump-flash).
 */

/** How long the highlight stays, matching the CSS animation. */
export const JUMP_FLASH_MS = 1200;

/** Highlight the line starting at this position, or clear with null. */
export const jumpFlashEffect = StateEffect.define<number | null>();

const flashLine = Decoration.line({ class: 'cm-jump-flash' });

export const jumpFlashField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decorations, tr) {
    let next = decorations.map(tr.changes);
    for (const effect of tr.effects) {
      if (!effect.is(jumpFlashEffect)) continue;
      next = effect.value === null ? Decoration.none : Decoration.set([flashLine.range(effect.value)]);
    }
    return next;
  },
  provide: (field) => EditorView.decorations.from(field),
});
