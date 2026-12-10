import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { DirectPrint } from '../DirectPrint';

// The paged preview lays the pages out in an iframe; here it only reports
// when it's ready, and records what DirectPrint asks of it.
const mockPrint = vi.fn<(onAfterPrint?: () => void) => boolean>(() => true);
let finishLayout: (() => void) | null = null;

vi.mock('../PagedPreview', () => ({
  PagedPreview: (props: {
    markdown: string;
    onRendered?: (pageCount: number) => void;
    ref?: { current: { print: typeof mockPrint } | null };
  }) => {
    if (props.ref) props.ref.current = { print: mockPrint };
    finishLayout = () => props.onRendered?.(3);
    return <div data-testid="paged-preview" data-markdown={props.markdown} />;
  },
}));

const mockLoading = vi.fn(() => 'toast-id');
const mockDismiss = vi.fn();
vi.mock('sonner', () => ({
  toast: {
    loading: () => mockLoading(),
    dismiss: (...args: unknown[]) => mockDismiss(...args),
  },
}));

vi.mock('@/stores', () => ({
  usePrintStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({ settings: { paperSize: 'A4', orientation: 'portrait' } }),
  useStyleStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({ globalStyles: {} }),
}));

describe('DirectPrint', () => {
  beforeEach(() => {
    mockPrint.mockReset();
    mockPrint.mockReturnValue(true);
    mockLoading.mockClear();
    mockDismiss.mockClear();
    finishLayout = null;
  });

  it('lays out the document off screen and says it is preparing', () => {
    render(<DirectPrint content="# Doc" onDone={vi.fn()} />);

    expect(screen.getByTestId('paged-preview')).toHaveAttribute('data-markdown', '# Doc');
    expect(screen.getByTestId('paged-preview').parentElement).toHaveAttribute('aria-hidden', 'true');
    expect(mockLoading).toHaveBeenCalledTimes(1);
    expect(mockPrint).not.toHaveBeenCalled();
  });

  it('opens the print dialog once the pages are ready, and finishes after it closes', () => {
    const onDone = vi.fn();
    render(<DirectPrint content="# Doc" onDone={onDone} />);

    act(() => finishLayout?.());

    expect(mockPrint).toHaveBeenCalledTimes(1);
    expect(mockPrint).toHaveBeenCalledWith(onDone);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('finishes right away when printing could not start', () => {
    mockPrint.mockReturnValue(false);
    const onDone = vi.fn();
    render(<DirectPrint content="# Doc" onDone={onDone} />);

    act(() => finishLayout?.());

    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('prints the document as it was when Print was clicked', () => {
    const { rerender } = render(<DirectPrint content="# Before" onDone={vi.fn()} />);
    rerender(<DirectPrint content="# After" onDone={vi.fn()} />);

    expect(screen.getByTestId('paged-preview')).toHaveAttribute('data-markdown', '# Before');
  });

  it('clears the preparing message when it goes away', () => {
    const { unmount } = render(<DirectPrint content="# Doc" onDone={vi.fn()} />);
    unmount();

    expect(mockDismiss).toHaveBeenCalledWith('toast-id');
  });
});
