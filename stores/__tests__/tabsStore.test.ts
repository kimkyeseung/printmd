import { describe, it, expect, beforeEach } from 'vitest';
import { useTabsStore, serializeTabs, deserializeTabs, openNewDocumentTab } from '../tabsStore';
import { useUIStore } from '../uiStore';

function resetStore() {
  useTabsStore.setState({ tabs: [], activeTabId: null });
}

describe('tabsStore', () => {
  beforeEach(() => {
    resetStore();
  });

  describe('addTab', () => {
    it('creates a new empty tab and sets it active', () => {
      const id = useTabsStore.getState().addTab();
      const { tabs, activeTabId } = useTabsStore.getState();

      expect(tabs).toHaveLength(1);
      expect(activeTabId).toBe(id);
      expect(tabs[0].title).toBe('Untitled');
      expect(tabs[0].content).toBe('');
      expect(tabs[0].documentId).toBeNull();
      expect(tabs[0].isDirty).toBe(false);
    });

    it('creates a tab with provided options', () => {
      const id = useTabsStore.getState().addTab({
        documentId: 'doc-1',
        content: '# Hello',
        title: 'My Doc',
      });
      const tab = useTabsStore.getState().tabs.find((t) => t.id === id)!;

      expect(tab.documentId).toBe('doc-1');
      expect(tab.content).toBe('# Hello');
      expect(tab.lastSavedContent).toBe('# Hello');
      expect(tab.title).toBe('My Doc');
      expect(tab.isDirty).toBe(false);
    });

    it('starts an unsaved tab dirty, and it stays dirty through edits', () => {
      const id = useTabsStore.getState().addTab({ content: '# Shared', unsaved: true });
      const tab = () => useTabsStore.getState().tabs.find((t) => t.id === id)!;

      expect(tab().isDirty).toBe(true);
      useTabsStore.getState().updateTabContent(id, '# Shared!');
      expect(tab().isDirty).toBe(true);
      useTabsStore.getState().markTabSaved(id, 'doc-1');
      expect(tab().isDirty).toBe(false);
    });

    it('keeps an empty unsaved tab clean', () => {
      const id = useTabsStore.getState().addTab({ content: '', unsaved: true });
      expect(useTabsStore.getState().tabs.find((t) => t.id === id)!.isDirty).toBe(false);
    });

    it('appends multiple tabs', () => {
      useTabsStore.getState().addTab({ title: 'Tab 1' });
      const id2 = useTabsStore.getState().addTab({ title: 'Tab 2' });
      const { tabs, activeTabId } = useTabsStore.getState();

      expect(tabs).toHaveLength(2);
      expect(activeTabId).toBe(id2); // last added is active
    });
  });

  describe('removeTab', () => {
    it('removes a tab', () => {
      const id1 = useTabsStore.getState().addTab({ title: 'Tab 1' });
      useTabsStore.getState().addTab({ title: 'Tab 2' });

      useTabsStore.getState().removeTab(id1);
      const { tabs } = useTabsStore.getState();

      expect(tabs).toHaveLength(1);
      expect(tabs[0].title).toBe('Tab 2');
    });

    it('activates adjacent tab when active tab is closed', () => {
      const id1 = useTabsStore.getState().addTab({ title: 'Tab 1' });
      const id2 = useTabsStore.getState().addTab({ title: 'Tab 2' });
      useTabsStore.getState().setActiveTab(id1);

      useTabsStore.getState().removeTab(id1);
      expect(useTabsStore.getState().activeTabId).toBe(id2);
    });

    it('activates last tab when closing the rightmost tab', () => {
      const id1 = useTabsStore.getState().addTab({ title: 'Tab 1' });
      const id2 = useTabsStore.getState().addTab({ title: 'Tab 2' });
      useTabsStore.getState().setActiveTab(id2);

      useTabsStore.getState().removeTab(id2);
      expect(useTabsStore.getState().activeTabId).toBe(id1);
    });

    it('creates a new empty tab when last tab is closed', () => {
      const id = useTabsStore.getState().addTab({ title: 'Only Tab' });

      useTabsStore.getState().removeTab(id);
      const { tabs, activeTabId } = useTabsStore.getState();

      expect(tabs).toHaveLength(1);
      expect(tabs[0].title).toBe('Untitled');
      expect(tabs[0].content).toBe('');
      expect(activeTabId).toBe(tabs[0].id);
    });

    it('does not change activeTabId when non-active tab is closed', () => {
      const id1 = useTabsStore.getState().addTab({ title: 'Tab 1' });
      const id2 = useTabsStore.getState().addTab({ title: 'Tab 2' });
      useTabsStore.getState().setActiveTab(id2);

      useTabsStore.getState().removeTab(id1);
      expect(useTabsStore.getState().activeTabId).toBe(id2);
    });

    it('ignores invalid tabId', () => {
      useTabsStore.getState().addTab({ title: 'Tab 1' });
      useTabsStore.getState().removeTab('nonexistent');

      expect(useTabsStore.getState().tabs).toHaveLength(1);
    });
  });

  describe('setActiveTab', () => {
    it('changes the active tab', () => {
      const id1 = useTabsStore.getState().addTab({ title: 'Tab 1' });
      useTabsStore.getState().addTab({ title: 'Tab 2' });

      useTabsStore.getState().setActiveTab(id1);
      expect(useTabsStore.getState().activeTabId).toBe(id1);
    });
  });

  describe('updateTabContent', () => {
    it('updates content and sets isDirty when content differs from lastSavedContent', () => {
      const id = useTabsStore.getState().addTab({ content: 'original' });

      useTabsStore.getState().updateTabContent(id, 'modified');
      const tab = useTabsStore.getState().tabs.find((t) => t.id === id)!;

      expect(tab.content).toBe('modified');
      expect(tab.isDirty).toBe(true);
    });

    it('sets isDirty false when content matches lastSavedContent', () => {
      const id = useTabsStore.getState().addTab({ content: 'original' });

      useTabsStore.getState().updateTabContent(id, 'modified');
      useTabsStore.getState().updateTabContent(id, 'original');
      const tab = useTabsStore.getState().tabs.find((t) => t.id === id)!;

      expect(tab.isDirty).toBe(false);
    });

    it('does not affect other tabs', () => {
      const id1 = useTabsStore.getState().addTab({ content: 'tab1' });
      const id2 = useTabsStore.getState().addTab({ content: 'tab2' });

      useTabsStore.getState().updateTabContent(id1, 'tab1-modified');

      const tab2 = useTabsStore.getState().tabs.find((t) => t.id === id2)!;
      expect(tab2.content).toBe('tab2');
      expect(tab2.isDirty).toBe(false);
    });
  });

  describe('markTabSaved', () => {
    it('resets isDirty and updates lastSavedContent', () => {
      const id = useTabsStore.getState().addTab({ content: 'original' });
      useTabsStore.getState().updateTabContent(id, 'modified');

      useTabsStore.getState().markTabSaved(id);
      const tab = useTabsStore.getState().tabs.find((t) => t.id === id)!;

      expect(tab.isDirty).toBe(false);
      expect(tab.lastSavedContent).toBe('modified');
    });

    it('updates documentId and title when provided', () => {
      const id = useTabsStore.getState().addTab();

      useTabsStore.getState().markTabSaved(id, 'doc-123', 'Saved Doc');
      const tab = useTabsStore.getState().tabs.find((t) => t.id === id)!;

      expect(tab.documentId).toBe('doc-123');
      expect(tab.title).toBe('Saved Doc');
    });

    it('does not change documentId/title when not provided', () => {
      const id = useTabsStore.getState().addTab({
        documentId: 'doc-1',
        title: 'Original',
        content: 'content',
      });
      useTabsStore.getState().updateTabContent(id, 'changed');

      useTabsStore.getState().markTabSaved(id);
      const tab = useTabsStore.getState().tabs.find((t) => t.id === id)!;

      expect(tab.documentId).toBe('doc-1');
      expect(tab.title).toBe('Original');
    });
  });

  describe('updateTabTitle', () => {
    it('updates only the title without affecting isDirty', () => {
      const id = useTabsStore.getState().addTab({ content: 'content', title: 'Old' });
      useTabsStore.getState().updateTabContent(id, 'modified');

      useTabsStore.getState().updateTabTitle(id, 'New Title');
      const tab = useTabsStore.getState().tabs.find((t) => t.id === id)!;

      expect(tab.title).toBe('New Title');
      expect(tab.isDirty).toBe(true); // unchanged
    });
  });

  describe('getActiveTab', () => {
    it('returns the active tab', () => {
      const id = useTabsStore.getState().addTab({ title: 'Active' });
      const tab = useTabsStore.getState().getActiveTab();

      expect(tab).toBeDefined();
      expect(tab!.id).toBe(id);
      expect(tab!.title).toBe('Active');
    });

    it('returns undefined when no tabs exist', () => {
      expect(useTabsStore.getState().getActiveTab()).toBeUndefined();
    });
  });

  describe('dirty dot logic', () => {
    it('new tab (no documentId) shows the dot once text is typed', () => {
      const id = useTabsStore.getState().addTab();
      useTabsStore.getState().updateTabContent(id, 'some text');
      const tab = useTabsStore.getState().tabs.find((t) => t.id === id)!;

      expect(tab.documentId).toBeNull();
      expect(tab.isDirty).toBe(true);
    });

    it('new tab hides the dot after it is saved as a document', () => {
      const id = useTabsStore.getState().addTab();
      useTabsStore.getState().updateTabContent(id, 'some text');
      useTabsStore.getState().markTabSaved(id, 'doc-1', 'Doc 1');
      const tab = useTabsStore.getState().tabs.find((t) => t.id === id)!;

      expect(tab.isDirty).toBe(false);
    });

    it('saved document shows dirty dot when modified', () => {
      const id = useTabsStore.getState().addTab({
        documentId: 'doc-1',
        content: 'saved content',
      });
      useTabsStore.getState().updateTabContent(id, 'modified');
      const tab = useTabsStore.getState().tabs.find((t) => t.id === id)!;

      expect(tab.isDirty).toBe(true);
    });

    it('saved document hides dirty dot after save', () => {
      const id = useTabsStore.getState().addTab({
        documentId: 'doc-1',
        content: 'saved content',
      });
      useTabsStore.getState().updateTabContent(id, 'modified');
      useTabsStore.getState().markTabSaved(id);
      const tab = useTabsStore.getState().tabs.find((t) => t.id === id)!;

      expect(tab.isDirty).toBe(false);
    });
  });

  describe('duplicate document prevention', () => {
    it('tabs with same documentId can be found', () => {
      useTabsStore.getState().addTab({ documentId: 'doc-1', title: 'Doc 1' });
      useTabsStore.getState().addTab({ documentId: 'doc-2', title: 'Doc 2' });

      const { tabs } = useTabsStore.getState();
      const existing = tabs.find((t) => t.documentId === 'doc-1');

      expect(existing).toBeDefined();
      expect(existing!.title).toBe('Doc 1');
    });
  });

  describe('persistence', () => {
    it('keeps the content of a tab that was never saved as a document', () => {
      const id = useTabsStore.getState().addTab({ content: '# Draft' });
      useTabsStore.getState().updateTabContent(id, '# Draft, edited');

      const restored = deserializeTabs(serializeTabs(useTabsStore.getState()));

      expect(restored.tabs[0].content).toBe('# Draft, edited');
      expect(restored.activeTabId).toBe(id);
    });

    it('does not store a clean document tab, which is restored from the document', () => {
      useTabsStore.getState().addTab({ documentId: 'doc-1', content: '# Saved' });

      const persisted = serializeTabs(useTabsStore.getState());

      expect(persisted.tabs[0].content).toBe('');
      expect(persisted.tabs[0].isDirty).toBe(false);
    });

    it('keeps unsaved edits to a document across a reload', () => {
      const id = useTabsStore.getState().addTab({ documentId: 'doc-1', content: '# Saved' });
      useTabsStore.getState().updateTabContent(id, '# Saved, then edited');

      useTabsStore.setState(deserializeTabs(serializeTabs(useTabsStore.getState())));
      useTabsStore.getState().restoreTabFromDocument(id, '# Saved');
      const tab = useTabsStore.getState().tabs[0];

      expect(tab.content).toBe('# Saved, then edited');
      expect(tab.lastSavedContent).toBe('# Saved');
      expect(tab.isDirty).toBe(true);
    });

    it('loads the document content into a clean document tab', () => {
      const id = useTabsStore.getState().addTab({ documentId: 'doc-1', content: '# Saved' });

      useTabsStore.setState(deserializeTabs(serializeTabs(useTabsStore.getState())));
      useTabsStore.getState().restoreTabFromDocument(id, '# Saved');
      const tab = useTabsStore.getState().tabs[0];

      expect(tab.content).toBe('# Saved');
      expect(tab.isDirty).toBe(false);
    });
  });
});

describe('openNewDocumentTab', () => {
  beforeEach(() => {
    resetStore();
  });

  it('switches preview-only mode to the editor', () => {
    useUIStore.setState({ viewMode: 'preview' });
    const id = openNewDocumentTab();
    expect(useTabsStore.getState().activeTabId).toBe(id);
    expect(useUIStore.getState().viewMode).toBe('editor');
  });

  it.each(['split', 'editor'] as const)('keeps %s mode', (mode) => {
    useUIStore.setState({ viewMode: mode });
    openNewDocumentTab();
    expect(useUIStore.getState().viewMode).toBe(mode);
  });
});
