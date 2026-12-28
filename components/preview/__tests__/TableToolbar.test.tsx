import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Preview } from '../Preview';
import { useStyleStore, useTabsStore, useUIStore } from '@/stores';
import en from '@/lib/i18n/dictionaries/en.json';

vi.mock('next/navigation', () => ({ useParams: () => ({ locale: 'en' }) }));

const text = en.editor.tableToolbar;
const TABLE = '| a | b |\n|---|---|\n| 1 | 2 |\n| 3 | 4 |';

function Harness({ markdown }: { markdown: string }) {
  const styles = useStyleStore((s) => s.globalStyles);
  return <Preview markdown={markdown} styles={styles} />;
}

function hover(selector: string) {
  const el = document.querySelector(`.preview-content ${selector}`)!;
  act(() => { fireEvent.pointerMove(el); });
}

describe('table toolbar', () => {
  beforeEach(() => {
    useStyleStore.getState().resetToDefault();
    useUIStore.setState({ isStylePanelOpen: false });
    expect(useTabsStore.getState()).toBeTruthy();
  });

  it('shows over a table, outside the document itself', () => {
    render(<Harness markdown={TABLE} />);
    expect(document.querySelector('.table-toolbar')).toBeNull();
    hover('td');
    expect(document.querySelector('.table-toolbar')).not.toBeNull();
    expect(document.querySelector('.preview-content .table-toolbar')).toBeNull();
  });

  it('leaves the document info card alone', () => {
    render(<Harness markdown={'---\ntitle: x\n---\n\ntext'} />);
    hover('table.frontmatter td');
    expect(document.querySelector('.table-toolbar')).toBeNull();
  });

  it('applies a preset in one undo step', () => {
    render(<Harness markdown={TABLE} />);
    hover('td');
    fireEvent.click(screen.getByRole('button', { name: text.preset }));
    const before = useStyleStore.temporal.getState().pastStates.length;
    fireEvent.click(screen.getByRole('button', { name: text.presets.report }));
    expect(useStyleStore.getState().elementStyles.table?.borderStyle).toBe('solid none');
    expect(useStyleStore.temporal.getState().pastStates.length).toBe(before + 1);
    expect(screen.getByRole('button', { name: text.preset }).textContent).toBe(text.presets.report);
  });

  it('adjusts stripes, spacing and header, and opens the style panel', () => {
    render(<Harness markdown={TABLE} />);
    hover('td');
    fireEvent.click(screen.getByRole('button', { name: text.stripes }));
    fireEvent.change(screen.getByRole('combobox', { name: text.density }), { target: { value: 'compact' } });
    fireEvent.click(screen.getByRole('button', { name: `${text.headerColor}: ${text.headerFills.accent}` }));
    const { elementStyles } = useStyleStore.getState();
    expect(elementStyles.tableEvenRow?.backgroundColor).toBe('transparent');
    expect(elementStyles.tableCell?.paddingTop).toBe(4);
    expect(elementStyles.tableHeader).toMatchObject({ backgroundColor: '#0066cc', color: '#ffffff', paddingTop: 4 });
    fireEvent.click(screen.getByRole('button', { name: text.more }));
    expect(useUIStore.getState()).toMatchObject({ isStylePanelOpen: true, styleElement: 'table' });
  });
});
