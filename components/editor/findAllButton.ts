import { ViewPlugin, type EditorView } from '@codemirror/view';
import { getSearchQuery, searchPanelOpen } from '@codemirror/search';
import { useSearchStore } from '@/stores/searchStore';

/**
 * A "Search all documents" button in CodeMirror's own search panel, which
 * only searches the document in the editor. It carries the query over to the
 * find panel in the sidebar.
 *
 * The panel is CodeMirror's, built on its own; the button is added to its DOM
 * once it is there rather than rebuilding the whole panel.
 */
export function findAllButton(label: string) {
  return ViewPlugin.fromClass(
    class {
      constructor(readonly view: EditorView) {
        this.attach();
      }

      update() {
        this.attach();
      }

      attach() {
        if (!searchPanelOpen(this.view.state)) return;
        const panel = this.view.dom.querySelector('.cm-search');
        if (!panel || panel.querySelector('.cm-find-all')) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'cm-button cm-find-all';
        button.textContent = label;
        button.addEventListener('click', () => {
          useSearchStore.getState().openSearch(getSearchQuery(this.view.state).search);
        });
        const close = panel.querySelector('[name=close]');
        panel.insertBefore(button, close);
      }
    },
  );
}
