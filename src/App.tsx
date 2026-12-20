import { useEffect, lazy, Suspense, useState } from "react";
import { RouterProvider } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import { router } from "./routes";
import { createQueryClient } from "./lib/queryClient";
import { attachQueryPersistence, hydrateQueryCache } from "./lib/queryPersistence";
import { AuthProvider } from "./contexts/AuthContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { ValentineProvider, useValentineMode } from "./contexts/ValentineContext";
import { BirthdayProvider, useBirthdayMode } from "./contexts/BirthdayContext";
import { ChristmasProvider, useChristmas } from "./contexts/ChristmasContext";
import { RelationshipRequestModal } from "./components/notifications/RelationshipRequestModal";
import { PwaLifecycle } from "./components/pwa/PwaLifecycle";
import { Toaster } from "./components/ui/sonner";

// Load seasonal overlays only while their respective event window is active.
const FloatingHearts = lazy(() =>
  import("./components/valentine/FloatingHearts").then((m) => ({ default: m.FloatingHearts }))
);
const ValentineWelcome = lazy(() =>
  import("./components/valentine/ValentineWelcome").then((m) => ({ default: m.ValentineWelcome }))
);
const BirthdayWelcome = lazy(() =>
  import("./components/birthday/BirthdayWelcome").then((m) => ({ default: m.BirthdayWelcome }))
);
const ChristmasOverlay = lazy(() =>
  import("./components/christmas/ChristmasOverlay").then((m) => ({ default: m.ChristmasOverlay }))
);

function SeasonalOverlays() {
  const { isValentineMode } = useValentineMode();
  const { isBirthdayMode } = useBirthdayMode();
  const { isChristmasMode } = useChristmas();

  if (!isValentineMode && !isBirthdayMode && !isChristmasMode) return null;

  return (
    <Suspense fallback={null}>
      {isValentineMode && (
        <>
          <FloatingHearts />
          <ValentineWelcome />
        </>
      )}
      {isBirthdayMode && <BirthdayWelcome />}
      {isChristmasMode && <ChristmasOverlay />}
    </Suspense>
  );
}

const App = () => {
  // Single QueryClient for the whole app lifetime. Lives outside the
  // AuthProvider so the data cache survives auth-context internals; hooks
  // consume both contexts further down the tree.
  const [queryClient] = useState(() => {
    const client = createQueryClient();
    hydrateQueryCache(client);
    return client;
  });

  useEffect(() => {
    return attachQueryPersistence(queryClient);
  }, [queryClient]);

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ValentineProvider>
            <BirthdayProvider>
              <ChristmasProvider>
                <div className="min-h-screen min-h-[100dvh]">
                  <RouterProvider router={router} />
                  <RelationshipRequestModal />
                  <SeasonalOverlays />
                  <PwaLifecycle />
                  <Toaster />
                </div>
              </ChristmasProvider>
            </BirthdayProvider>
          </ValentineProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
};

export default App;
