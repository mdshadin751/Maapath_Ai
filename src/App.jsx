import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import LandingPage from './pages/LandingPage';
import GuidePage from './pages/GuidePage';
import MotherDashboard from './pages/MotherDashboard';
import MotherOnboarding from './pages/MotherOnboarding';
import MotherChat from './pages/MotherChat';
import MotherRecords from './pages/MotherRecords';
import ChwPortal from './pages/ChwPortal';
import AdminCommandCenter from './pages/AdminCommandCenter';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/guide" element={<GuidePage />} />
          <Route path="/mother" element={<MotherDashboard />} />
          <Route path="/mother/onboarding" element={<MotherOnboarding />} />
          <Route path="/login" element={<MotherOnboarding />} />
          <Route path="/mother/chat" element={<MotherChat />} />
          <Route path="/mother/records" element={<MotherRecords />} />
          <Route path="/chw" element={<ChwPortal />} />
          <Route path="/admin" element={<AdminCommandCenter />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
