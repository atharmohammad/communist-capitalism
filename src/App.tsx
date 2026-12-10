import { Route, Routes } from "react-router"

import { ErrorBoundary } from "@/components/error-boundary"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Home } from "@/pages/home"
import { BotPage } from "@/pages/bot"
import { CallPage } from "@/pages/call"
import { CallDetailPage } from "@/pages/call-detail"
import { CallerPage, CallersPage } from "@/pages/callers"
import { CreatePage } from "@/pages/create"
import { NotFound } from "@/pages/not-found"

// Every page is a route here. Hosting serves index.html for any path without a file
// extension, so deep links and reloads land on the right page.
export function App() {
  return (
    <ErrorBoundary>
      <TooltipProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/bot" element={<BotPage />} />
          <Route path="/call" element={<CallPage />} />
          <Route path="/calls/:callId" element={<CallDetailPage />} />
          <Route path="/callers" element={<CallersPage />} />
          <Route path="/callers/:handle" element={<CallerPage />} />
          <Route path="/create" element={<CreatePage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        <Toaster />
      </TooltipProvider>
    </ErrorBoundary>
  )
}
