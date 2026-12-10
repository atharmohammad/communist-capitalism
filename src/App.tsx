import { Navigate, Route, Routes } from "react-router"

import { ErrorBoundary } from "@/components/error-boundary"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Home } from "@/pages/home"
import { BotPage } from "@/pages/bot"
import { CallDetailPage } from "@/pages/call-detail"
import { CallerPage, CallersPage } from "@/pages/callers"
import { CreatePage } from "@/pages/create"
import { NotFound } from "@/pages/not-found"
import { PLATFORM } from "@/lib/mode"

// Every page is a route here. Hosting serves index.html for any path without a file
// extension, so deep links and reloads land on the right page.
export function App() {
  return (
    <ErrorBoundary>
      <TooltipProvider>
        <Routes>
          <Route path="/" element={PLATFORM ? <Home /> : <BotPage />} />
          <Route path="/bot" element={<BotPage />} />
          {/* The old Make a call page: its two steps now sit on the home page. */}
          <Route path="/call" element={<Navigate to="/" replace />} />
          <Route path="/calls/:callId" element={<CallDetailPage />} />
          <Route path="/callers" element={<CallersPage />} />
          <Route path="/callers/:handle" element={<CallerPage />} />
          {PLATFORM ? <Route path="/create" element={<CreatePage />} /> : null}
          <Route path="*" element={<NotFound />} />
        </Routes>
        <Toaster />
      </TooltipProvider>
    </ErrorBoundary>
  )
}
