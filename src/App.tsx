import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/app/providers/AuthContext";
import { TelemetryProvider } from "@/app/providers/TelemetryContext";
import { MissionControlProvider } from "@/app/providers/MissionControlContext";
import { NetworkSessionProvider } from "@/app/providers/NetworkSessionContext";
import { AppRoutes } from "@/app/routes/AppRoutes";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <TelemetryProvider>
            <MissionControlProvider>
              <NetworkSessionProvider>
                <AppRoutes />
              </NetworkSessionProvider>
            </MissionControlProvider>
          </TelemetryProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
