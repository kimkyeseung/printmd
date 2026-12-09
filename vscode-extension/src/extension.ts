import * as vscode from 'vscode';
import { planOpen } from './documentUrl';
import { hasLocalImages } from './localImages';

const COMMAND_ID = 'printmd.openInPrintmd';
const HIDE_IMAGE_NOTICE_KEY = 'printmd.hideLocalImageNotice';

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand(COMMAND_ID, (uri?: vscode.Uri) =>
      openInPrintmd(context, uri),
    ),
  );
}

export function deactivate(): void {}

/**
 * The editor title button and the explorer menu pass the file's URI; the
 * command palette passes nothing, so fall back to the active editor.
 * openTextDocument returns the open document when there is one, so unsaved
 * edits are included.
 */
async function resolveDocument(uri?: vscode.Uri): Promise<vscode.TextDocument | undefined> {
  if (uri instanceof vscode.Uri) {
    return vscode.workspace.openTextDocument(uri);
  }
  return vscode.window.activeTextEditor?.document;
}

async function openInPrintmd(context: vscode.ExtensionContext, uri?: vscode.Uri): Promise<void> {
  let document: vscode.TextDocument | undefined;
  try {
    document = await resolveDocument(uri);
  } catch (error) {
    void vscode.window.showErrorMessage(
      vscode.l10n.t('Could not read the file: {0}', String(error)),
    );
    return;
  }
  if (!document) {
    void vscode.window.showWarningMessage(vscode.l10n.t('Open a Markdown file first.'));
    return;
  }

  const content = document.getText();
  const baseUrl = vscode.workspace.getConfiguration('printmd').get<string>('url', '');
  const plan = planOpen(content, baseUrl);

  if (plan.kind === 'empty') {
    void vscode.window.showInformationMessage(vscode.l10n.t('This document is empty.'));
    return;
  }

  if (plan.kind === 'clipboard') {
    await vscode.env.clipboard.writeText(plan.content);
  }

  const opened = await vscode.env.openExternal(vscode.Uri.parse(plan.url, true));
  if (!opened) return;

  if (plan.kind === 'clipboard') {
    void vscode.window.showInformationMessage(
      vscode.l10n.t('The document is too large for a link, so it was copied to the clipboard. Paste it into printmd.'),
    );
  }

  if (hasLocalImages(content)) {
    void showLocalImageNotice(context);
  }
}

async function showLocalImageNotice(context: vscode.ExtensionContext): Promise<void> {
  if (context.globalState.get<boolean>(HIDE_IMAGE_NOTICE_KEY)) return;

  const dontShowAgain = vscode.l10n.t("Don't show again");
  const choice = await vscode.window.showInformationMessage(
    vscode.l10n.t('Images stored as local files are not sent to printmd. Use image URLs, or add the images in printmd.'),
    dontShowAgain,
  );
  if (choice === dontShowAgain) {
    await context.globalState.update(HIDE_IMAGE_NOTICE_KEY, true);
  }
}
