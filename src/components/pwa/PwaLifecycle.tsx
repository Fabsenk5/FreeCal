import { useEffect } from 'react';
import { Download, Share, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { usePwaInstall } from '@/hooks/usePwaInstall';

/**
 * Listens for Service Worker updates via the standard browser API and prompts
 * the user with a persistent "Aktualisieren" toast when a new build is ready.
 */
export function PwaLifecycle() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    let cancelled = false;
    let refreshing = false;

    const showUpdateToast = (waitingWorker: ServiceWorker) => {
      if (cancelled) return;
      toast('Neue Version verfügbar', {
        description: 'Aktualisiere FreeCal für die neuesten Verbesserungen.',
        duration: Infinity,
        id: 'pwa-sw-update',
        action: {
          label: 'Aktualisieren',
          onClick: () => {
            waitingWorker.postMessage({ type: 'SKIP_WAITING' });
          },
        },
      });
    };

    const handleControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        if (!reg || cancelled) return;
        if (reg.waiting && navigator.serviceWorker.controller) {
          showUpdateToast(reg.waiting);
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              showUpdateToast(installing);
            }
          });
        });
      })
      .catch(() => {
        // Ignore registration check errors in restricted contexts.
      });

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
    };
  }, []);

  return null;
}

/** Compact dismissible PWA install hint for Profile settings. */
export function PwaInstallCard() {
  const { canPromptInstall, isIosSafari, isStandalone, dismissed, promptInstall, dismiss } =
    usePwaInstall();

  if (isStandalone || dismissed || (!canPromptInstall && !isIosSafari)) {
    return null;
  }

  return (
    <div className="relative rounded-xl border border-primary/30 bg-primary/10 p-4">
      <button
        type="button"
        onClick={dismiss}
        aria-label="Hinweis schließen"
        className="absolute right-2.5 top-2.5 rounded-full p-1 text-muted-foreground hover:bg-background/50 hover:text-foreground"
      >
        <X className="h-3.5 w-3.5" />
      </button>
      <div className="flex items-start gap-3 pr-5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
          {canPromptInstall ? <Download className="h-4 w-4" /> : <Share className="h-4 w-4" />}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <h3 className="text-sm font-semibold">Als App installieren</h3>
          {canPromptInstall ? (
            <>
              <p className="text-xs text-muted-foreground">
                Füge FreeCal zum Startbildschirm hinzu – schneller Start &amp; Vollbildmodus.
              </p>
              <Button size="sm" className="mt-1 h-8 text-xs" onClick={() => void promptInstall()}>
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Installieren
              </Button>
            </>
          ) : (
            <p className="text-xs text-muted-foreground">
              Tippe in Safari auf <strong>Teilen</strong> und dann auf{' '}
              <strong>Zum Home-Bildschirm</strong>, um FreeCal als App zu nutzen.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
