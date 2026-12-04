'use client';

import { useEffect } from 'react';
import { isChunkLoadError, reloadForNewVersion } from '@/lib/chunkReload';
import { useAppStrings } from '@/lib/i18n/appStrings';

/**
 * Last-resort boundary for errors in the [locale] layout itself, which
 * app/[locale]/error.tsx can't catch. It replaces the document shell, so it
 * renders its own <html>/<body> and doesn't rely on the app's stylesheet.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  const text = useAppStrings();

  useEffect(() => {
    console.error(error);
    if (isChunkLoadError(error)) reloadForNewVersion();
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.75rem',
          minHeight: '100vh',
          padding: '1.5rem',
          textAlign: 'center',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <h1 style={{ fontSize: '1.25rem', margin: 0 }}>{text.errorPage.title}</h1>
        <p style={{ maxWidth: '28rem', margin: 0, color: '#666' }}>{text.errorPage.description}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            marginTop: '1rem',
            padding: '0.5rem 1rem',
            border: 0,
            borderRadius: '0.375rem',
            background: '#0066cc',
            color: '#fff',
            fontSize: '0.875rem',
            cursor: 'pointer',
          }}
        >
          {text.errorPage.reload}
        </button>
      </body>
    </html>
  );
}
