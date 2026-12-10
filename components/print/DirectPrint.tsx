'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { usePrintStore, useStyleStore } from '@/stores';
import { useAppStrings } from '@/lib/i18n/appStrings';
import { PagedPreview, type PagedPreviewHandle } from './PagedPreview';

interface DirectPrintProps {
  content: string;
  /** Called once the print dialog has closed, or printing couldn't start. */
  onDone: () => void;
}

/**
 * Print without opening the preview.
 *
 * Lays the pages out off screen with the saved print settings — the same
 * PagedPreview the print preview shows, so the paper, margins, header and
 * footer match — and opens the browser's print dialog once they're ready.
 */
export function DirectPrint({ content, onDone }: DirectPrintProps) {
  const settings = usePrintStore((state) => state.settings);
  const styles = useStyleStore((state) => state.globalStyles);
  const preparing = useAppStrings().toast.preparingPrint;
  const previewRef = useRef<PagedPreviewHandle>(null);
  const [isReady, setIsReady] = useState(false);
  // Print the document as it was when Print was clicked, not as it is being edited.
  const [markdown] = useState(content);

  // Shown until the print dialog closes; laying out a long document takes a moment.
  useEffect(() => {
    const id = toast.loading(preparing);
    return () => {
      toast.dismiss(id);
    };
  }, [preparing]);

  useEffect(() => {
    if (isReady && !previewRef.current?.print(onDone)) onDone();
  }, [isReady, onDone]);

  return (
    // Off screen but laid out: pagination measures the document, which an
    // element with display: none wouldn't have.
    <div aria-hidden="true" style={{ position: 'fixed', top: 0, left: -100000, pointerEvents: 'none' }}>
      <PagedPreview
        ref={previewRef}
        markdown={markdown}
        styles={styles}
        settings={settings}
        onRendered={() => setIsReady(true)}
      />
    </div>
  );
}

export default DirectPrint;
