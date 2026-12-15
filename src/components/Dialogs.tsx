import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { saveTextFile } from '../platform/files';

/**
 * Eigene Dialoge statt confirm()/alert(): Die Online-Version (Artefakt)
 * blockiert Browser-Dialoge. Funktioniert in beiden Varianten gleich.
 */

interface ConfirmOpts {
  okLabel?: string;
  danger?: boolean;
}

type DialogState =
  | { kind: 'confirm'; message: string; opts: ConfirmOpts; resolve: (v: boolean) => void }
  | { kind: 'notify'; message: string; resolve: () => void }
  | { kind: 'text'; title: string; text: string; resolve: () => void };

interface DialogApi {
  confirm(message: string, opts?: ConfirmOpts): Promise<boolean>;
  notify(message: string): Promise<void>;
  /** Datei anbieten; geht das nicht, Inhalt zum Kopieren anzeigen */
  exportText(filename: string, text: string, mime?: string): Promise<void>;
}

const DialogContext = createContext<DialogApi | null>(null);

export function DialogProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<DialogState | null>(null);

  const confirm = useCallback(
    (message: string, opts: ConfirmOpts = {}) =>
      new Promise<boolean>((resolve) => setDialog({ kind: 'confirm', message, opts, resolve })),
    [],
  );
  const notify = useCallback(
    (message: string) => new Promise<void>((resolve) => setDialog({ kind: 'notify', message, resolve })),
    [],
  );
  const exportText = useCallback(async (filename: string, text: string, mime?: string) => {
    const outcome = await saveTextFile(filename, text, mime);
    if (outcome === 'unavailable') {
      await new Promise<void>((resolve) => setDialog({ kind: 'text', title: filename, text, resolve }));
    }
  }, []);

  const close = (value?: boolean) => {
    if (!dialog) return;
    if (dialog.kind === 'confirm') dialog.resolve(Boolean(value));
    else dialog.resolve();
    setDialog(null);
  };

  return (
    <DialogContext.Provider value={{ confirm, notify, exportText }}>
      {children}
      {dialog && <DialogView dialog={dialog} close={close} />}
    </DialogContext.Provider>
  );
}

function DialogView({ dialog, close }: { dialog: DialogState; close: (v?: boolean) => void }) {
  const okRef = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => close(false)}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        {dialog.kind === 'text' ? (
          <>
            <h2>{dialog.title}</h2>
            <p className="muted small">Download ist hier nicht möglich. Kopiere den Inhalt und speichere ihn selbst.</p>
            <textarea readOnly rows={12} value={dialog.text} onFocus={(e) => e.currentTarget.select()} />
            <div className="btn-row end">
              <button onClick={() => close()}>Schließen</button>
              <button ref={okRef} className="primary" onClick={() => copy(dialog.text)}>
                {copied ? 'Kopiert ✓' : 'Kopieren'}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="modal-message">{dialog.message}</p>
            <div className="btn-row end">
              {dialog.kind === 'confirm' && <button onClick={() => close(false)}>Abbrechen</button>}
              <button
                ref={okRef}
                className={dialog.kind === 'confirm' && dialog.opts.danger ? 'danger-solid' : 'primary'}
                onClick={() => close(true)}
              >
                {dialog.kind === 'confirm' ? dialog.opts.okLabel ?? 'OK' : 'OK'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function useDialog(): DialogApi {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error('useDialog außerhalb des DialogProvider');
  return ctx;
}
