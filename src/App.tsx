import { BrowserRouter, Route, Routes } from "react-router-dom";
import Camp from "./game/Camp";
import { lazy, Suspense } from "react";
const DesignKitDemo = lazy(() => import("./pages/_design"));
import { ThemeProvider } from "@/components/theme-provider";

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/_design" element={<Suspense fallback={null}><DesignKitDemo /></Suspense>} />
          <Route path="/" element={<Camp />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
