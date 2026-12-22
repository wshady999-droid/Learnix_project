"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { toast } from "sonner";
import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import { Download, CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface PWAInstallButtonProps {
  className?: string;
  variant?: "default" | "compact" | "header";
  showLabel?: boolean;
}

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface NavigatorStandalone extends Navigator {
  standalone?: boolean;
}

interface WindowWithMSStream extends Window {
  MSStream?: unknown;
}

function getInitialIOS(): boolean {
  if (typeof window === "undefined") return false;
  const win = window as WindowWithMSStream;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !win.MSStream;
}

function getInitialStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as NavigatorStandalone).standalone === true
  );
}

function getInitialInstalled(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem("learnix-pwa-installed") === "true";
}

// Capture beforeinstallprompt globally so lazy-mounted buttons (e.g. inside dropdown menus)
// never miss the event that fired on initial page load.
let sharedDeferredPrompt: BeforeInstallPromptEvent | null = null;
const promptSubscribers = new Set<(ev: BeforeInstallPromptEvent | null) => void>();
let globalListenerAttached = false;

function ensureGlobalPwaListeners() {
  if (typeof window === "undefined" || globalListenerAttached) return;
  globalListenerAttached = true;

  window.addEventListener("beforeinstallprompt", (e: Event) => {
    e.preventDefault();
    sharedDeferredPrompt = e as BeforeInstallPromptEvent;
    try {
      localStorage.removeItem("learnix-pwa-installed");
    } catch {
      // Ignore storage access errors
    }
    promptSubscribers.forEach((cb) => cb(sharedDeferredPrompt));
  });

  window.addEventListener("appinstalled", () => {
    sharedDeferredPrompt = null;
    try {
      localStorage.setItem("learnix-pwa-installed", "true");
    } catch {
      // Ignore storage access errors
    }
    promptSubscribers.forEach((cb) => cb(null));
  });
}

if (typeof window !== "undefined") {
  ensureGlobalPwaListeners();
}

export function PWAInstallButton({
  className,
  variant = "default",
  showLabel = true,
}: PWAInstallButtonProps) {
  const { t } = useLocale();
  const deferredPrompt = useRef<BeforeInstallPromptEvent | null>(null);
  const [mounted, setMounted] = useState(false);
  const [showButton, setShowButton] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [installState, setInstallState] = useState<
    "idle" | "prompting" | "installed" | "dismissed" | "unsupported"
  >("idle");
  const [isStandalone, setIsStandalone] = useState(false);
  const [hasPromptSupport, setHasPromptSupport] = useState(false);

  useEffect(() => {
    ensureGlobalPwaListeners();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    setIsIOS(getInitialIOS());
    setIsStandalone(getInitialStandalone());

    if (sharedDeferredPrompt) {
      deferredPrompt.current = sharedDeferredPrompt;
      setShowButton(true);
      setHasPromptSupport(true);
      setIsInstalled(false);
      setInstallState("idle");
    } else {
      setIsInstalled(getInitialInstalled());
    }
  }, []);

  // Listen for beforeinstallprompt event
  useEffect(() => {
    const syncPrompt = (ev: BeforeInstallPromptEvent | null) => {
      deferredPrompt.current = ev;
      if (ev) {
        setShowButton(true);
        setHasPromptSupport(true);
        setIsInstalled(false);
        setInstallState("idle");
      }
    };
    promptSubscribers.add(syncPrompt);

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setShowButton(false);
      setInstallState("installed");
      console.log("[PWA] Learnix was installed");
    };

    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      promptSubscribers.delete(syncPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstallClick = useCallback(async () => {
    const promptEvent = deferredPrompt.current ?? sharedDeferredPrompt;
    // If we have a deferred prompt, use it
    if (promptEvent) {
      setInstallState("prompting");

      try {
        await promptEvent.prompt();
        const choiceResult = await promptEvent.userChoice;

        if (choiceResult.outcome === "accepted") {
          setIsInstalled(true);
          setShowButton(false);
          setInstallState("installed");
          localStorage.setItem("learnix-pwa-installed", "true");
          deferredPrompt.current = null;
          sharedDeferredPrompt = null;
        } else {
          setInstallState("dismissed");
          setTimeout(() => setInstallState("idle"), 3000);
        }
      } catch (error) {
        console.error("[PWA] Installation failed:", error);
        setInstallState("dismissed");
        setTimeout(() => setInstallState("idle"), 3000);
      }
      return;
    }

    // No deferred prompt - show appropriate guidance
    if (isIOS) {
      window.dispatchEvent(new CustomEvent("pwa-open-ios-guide"));
    } else {
      // For non-iOS without prompt support, show guidance
      setInstallState("unsupported");
      toast.info(t.pwa.installUnavailable || "Click the install icon in your browser's address bar to install Learnix.");
      setTimeout(() => setInstallState("idle"), 5000);
    }
  }, [isIOS, t.pwa.installUnavailable]);

  // Don't render if already installed and running in standalone mode
  if (!mounted) {
    return null;
  }

  if (isInstalled && isStandalone) {
    return null;
  }

  // For iOS, show the install button that opens the guide
  if (isIOS && !isInstalled) {
    const isUnsupported = installState === "unsupported";
    return (
      <Button
        variant={isUnsupported ? "gold" : "gold-outline"}
        size={variant === "compact" ? "sm" : variant === "header" ? "icon-sm" : "md"}
        className={cn("gap-2", variant === "header" && "p-1.5", className)}
        onClick={() => window.dispatchEvent(new CustomEvent("pwa-open-ios-guide"))}
        aria-label={t.pwa.installButton}
      >
        {showLabel && !variant.includes("header") && (
          <span>{isUnsupported ? t.pwa.installUnavailable : t.pwa.installButton}</span>
        )}
        <Download className="size-4" aria-hidden="true" />
      </Button>
    );
  }

  // For Android/Desktop with beforeinstallprompt support
  if (showButton && hasPromptSupport) {
    const isPrompting = installState === "prompting";
    const isInstalledState = installState === "installed";

    if (isInstalledState) {
      return (
        <Button
          variant="gold"
          size={variant === "compact" ? "sm" : variant === "header" ? "icon-sm" : "md"}
          className={cn("gap-2", variant === "header" && "p-1.5", className)}
          disabled
          aria-label={t.pwa.alreadyInstalled}
        >
          {showLabel && !variant.includes("header") && <span>{t.pwa.alreadyInstalled}</span>}
          <CheckCircle2 className="size-4" aria-hidden="true" />
        </Button>
      );
    }

    return (
      <Button
        variant="gold"
        size={variant === "compact" ? "sm" : variant === "header" ? "icon-sm" : "md"}
        className={cn("gap-2", variant === "header" && "p-1.5", className)}
        onClick={handleInstallClick}
        disabled={isPrompting}
        aria-label={t.pwa.installButton}
        aria-busy={isPrompting}
      >
        {isPrompting ? (
          <>
            <span className="animate-pulse">{t.pwa.installing}</span>
          </>
        ) : showLabel && !variant.includes("header") ? (
          <span>{t.pwa.installButton}</span>
        ) : null}
        <Download className="size-4" aria-hidden="true" />
      </Button>
    );
  }

  // Fallback: show button for browsers that don't fire beforeinstallprompt
  // but might still be installable (or show guidance)
  if (!isInstalled && !isIOS) {
    const isUnsupported = installState === "unsupported";

    // Show a button that explains how to install or triggers the prompt if it becomes available
    return (
      <Button
        variant={isUnsupported ? "outline" : "gold-outline"}
        size={variant === "compact" ? "sm" : variant === "header" ? "icon-sm" : "md"}
        className={cn("gap-2", variant === "header" && "p-1.5", className)}
        onClick={handleInstallClick}
        aria-label={t.pwa.installButton}
      >
        {showLabel && !variant.includes("header") && (
          <span>{isUnsupported ? t.pwa.installUnavailable : t.pwa.installButton}</span>
        )}
        <Download className="size-4" aria-hidden="true" />
      </Button>
    );
  }

  return null;
}

interface IOSInstallGuideProps {
  isOpen: boolean;
  onClose: () => void;
}

export function IOSInstallGuide({ isOpen, onClose }: IOSInstallGuideProps) {
  const { t } = useLocale();

  if (!isOpen) return null;

  const isIPad = /iPad/.test(navigator.userAgent);
  const deviceName = isIPad ? "iPad" : "iPhone";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-title"
    >
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="ios-install-title" className="text-lg font-semibold text-foreground">
              {t.pwa.installPromptTitle}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t.pwa.installPromptDescriptionIOS}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label={t.common.close}
          >
            <XCircle className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-6 space-y-4">
          <div className="rounded-xl border border-border bg-muted p-4 text-left">
            <p className="mb-3 text-sm font-medium text-foreground">
              {deviceName === "iPad" ? "On iPad:" : "On iPhone:"}
            </p>
            <ol className="space-y-3 text-sm text-foreground">
              <li className="flex items-start gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  1
                </span>
                <span>
                  Open Learnix in <strong>Safari</strong> (not Chrome or other browsers)
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  2
                </span>
                <span>
                  Tap the <strong>Share button</strong>{" "}
                  <svg
                    className="ml-1 inline size-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    aria-hidden="true"
                  >
                    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                    <polyline points="16 6 12 2 8 6" />
                    <line x1={12} y1={2} x2={12} y2={15} />
                  </svg>{" "}
                  at the bottom of the screen
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  3
                </span>
                <span>
                  Scroll down and tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  4
                </span>
                <span>
                  Tap <strong>&ldquo;Add&rdquo;</strong> in the top right corner
                </span>
              </li>
            </ol>
          </div>

          <div className="rounded-xl border border-border bg-muted p-4 text-left">
            <p className="mb-2 text-sm font-medium text-foreground">What you&rsquo;ll get:</p>
            <ul className="space-y-1.5 text-sm text-foreground">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="size-4 shrink-0 text-emerald-500" aria-hidden="true" />
                <span>Learnix icon on your home screen</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="size-4 shrink-0 text-emerald-500" aria-hidden="true" />
                <span>Full-screen app experience (no browser UI)</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="size-4 shrink-0 text-emerald-500" aria-hidden="true" />
                <span>Faster access to your courses and AI assistant</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="size-4 shrink-0 text-emerald-500" aria-hidden="true" />
                <span>Offline access to cached content</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <Button variant="gold" className="flex-1" onClick={onClose}>
            {t.common.close}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function PWAInstallProvider({ children }: { children: React.ReactNode }) {
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    ensureGlobalPwaListeners();
    const handleOpen = () => setShowIOSGuide(true);
    window.addEventListener("pwa-open-ios-guide", handleOpen);
    return () => window.removeEventListener("pwa-open-ios-guide", handleOpen);
  }, []);

  return (
    <>
      {children}
      <IOSInstallGuide isOpen={showIOSGuide} onClose={() => setShowIOSGuide(false)} />
    </>
  );
}

export function useIOSInstallGuide() {
  const [show, setShow] = useState(false);
  return {
    show,
    open: () => setShow(true),
    close: () => setShow(false),
  };
}
