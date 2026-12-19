import { lazy, Suspense, useState } from "react";
import { RouterProvider } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import { router } from "./routes";
import { createQueryClient } from "./lib/queryClient";
import { AuthProvider } from "./contexts/AuthContext";
import { ValentineProvider, useValentineMode } from "./contexts/ValentineContext";
import { BirthdayProvider, useBirthdayMode } from "./contexts/BirthdayContext";
import { RelationshipRequestModal } from "./components/notifications/RelationshipRequestModal";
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

function SeasonalOverlays() {
  const { isValentineMode } = useValentineMode();
  const { isBirthdayMode } = useBirthdayMode();

  if (!isValentineMode && !isBirthdayMode) return null;

  return (
    <Suspense fallback={null}>
      {isValentineMode && (
        <>
          <FloatingHearts />
          <ValentineWelcome />
        </>
      )}
      {isBirthdayMode && <BirthdayWelcome />}
    </Suspense>
  );
}

const App = () => {
  // Single QueryClient for the whole app lifetime. Lives outside the
  // AuthProvider so the data cache survives auth-context internals; hooks
  // consume both contexts further down the tree.
  const [queryClient] = useState(() => createQueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ValentineProvider>
          <BirthdayProvider>
            <div className="min-h-screen">
              <RouterProvider router={router} />
              <RelationshipRequestModal />
              <SeasonalOverlays />
              <Toaster />
            </div>
          </BirthdayProvider>
        </ValentineProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;
