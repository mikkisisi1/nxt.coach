import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/lib/auth";
import LandingPage from "@/pages/LandingPage";
import AuthPage from "@/pages/AuthPage";
import SubjectsPage from "@/pages/SubjectsPage";
import ChatPage from "@/pages/ChatPage";
import PricingPage from "@/pages/PricingPage";

function App() {
  return (
    <div className="App nxt-grain">
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/subjects" element={<SubjectsPage />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </div>
  );
}

export default App;
