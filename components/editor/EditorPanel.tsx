'use client';

import { memo, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { insertLocalImages } from '@/lib/images/insertImages';
import { useAppStrings } from '@/lib/i18n/appStrings';
import { Editor, type EditorRef } from './Editor';
import { Toolbar } from './Toolbar';
import type { ToolbarAction } from '@/types/editor';

interface EditorPanelProps {
  value: string;
  onChange: (value: string) => void;
}

// `image` opens a file picker instead (see handleToolbarAction).
const toolbarActions: Record<Exclude<ToolbarAction, 'image'>, { before: string; after: string }> = {
  bold: { before: '**', after: '**' },
  italic: { before: '_', after: '_' },
  h1: { before: '# ', after: '' },
  h2: { before: '## ', after: '' },
  h3: { before: '### ', after: '' },
  link: { before: '[', after: '](url)' },
  code: { before: '`', after: '`' },
  codeblock: { before: '```\n', after: '\n```' },
  hr: { before: '\n---\n', after: '' },
  quote: { before: '> ', after: '' },
  ul: { before: '- ', after: '' },
  ol: { before: '1. ', after: '' },
};

export const EditorPanel = memo(function EditorPanel({ value, onChange }: EditorPanelProps) {
  const editorRef = useRef<EditorRef>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const imageSaveFailed = useAppStrings().toast.imageSaveFailed;

  const handleImageFiles = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = '';
    void insertLocalImages(files, () => toast.error(imageSaveFailed));
  }, [imageSaveFailed]);

  const handleToolbarAction = useCallback((action: ToolbarAction) => {
    if (action === 'image') {
      imageInputRef.current?.click();
      return;
    }
    const { before, after } = toolbarActions[action];

    if (editorRef.current) {
      editorRef.current.insertText(before, after);
    }
  }, []);

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-10 items-center border-b border-[var(--ui-border)]">
        <Toolbar onAction={handleToolbarAction} />
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={handleImageFiles}
        />
      </div>
      <div className="flex-1 overflow-hidden">
        <Editor ref={editorRef} value={value} onChange={onChange} />
      </div>
    </div>
  );
});

export default EditorPanel;
