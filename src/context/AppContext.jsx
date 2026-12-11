import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getActiveMotherId,
  getAvailableMotherProfiles,
  getChwOfflineQueue,
  getMotherDashboard,
  hasCustomOnboardedMother,
  loginMotherByPhone,
  queueChwOfflinePatient,
  registerMotherSelf,
  setActiveMotherId as persistActiveMotherId,
  setMotherNewbornMode,
  syncChwPatients,
  USE_MOCK_DATA,
} from '../services/api';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [language, setLanguage] = useState('bn');
  const [theme, setTheme] = useState(() => {
    try {
      const saved = window.localStorage.getItem('maapath_theme_v1');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [activeRole, setActiveRole] = useState('mother');
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState(() => getChwOfflineQueue());
  const [activeMotherId, setActiveMotherId] = useState(() => getActiveMotherId());
  const [motherDashboard, setMotherDashboard] = useState(null);
  const [availableMotherProfiles, setAvailableMotherProfiles] = useState(() =>
    getAvailableMotherProfiles()
  );
  const [latestReferral, setLatestReferral] = useState(null);

  const toggleLanguage = useCallback(() => {
    setLanguage((prev) => (prev === 'bn' ? 'en' : 'bn'));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language === 'bn' ? 'bn' : 'en';
    }
  }, [language]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('theme-dark', 'theme-light');
      document.documentElement.classList.add(theme === 'light' ? 'theme-light' : 'theme-dark');
    }
    try {
      window.localStorage.setItem('maapath_theme_v1', theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  const refreshMotherDashboard = useCallback(async (motherId) => {
    const targetId = motherId || getActiveMotherId();
    try {
      const data = await getMotherDashboard(targetId);
      setMotherDashboard(data);
      setAvailableMotherProfiles(getAvailableMotherProfiles());
      return data;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    refreshMotherDashboard(activeMotherId);
  }, [activeMotherId, refreshMotherDashboard]);

  const switchMotherProfile = useCallback(
    async (motherId) => {
      persistActiveMotherId(motherId);
      setActiveMotherId(motherId);
      const data = await refreshMotherDashboard(motherId);
      return data;
    },
    [refreshMotherDashboard]
  );

  const loginReturningMother = useCallback(
    async (phone, otpCode = '1234') => {
      const res = await loginMotherByPhone(phone, otpCode);
      setActiveMotherId(res.mother_id);
      await refreshMotherDashboard(res.mother_id);
      return res;
    },
    [refreshMotherDashboard]
  );

  const completeMotherOnboarding = useCallback(async (payload) => {
    const result = await registerMotherSelf(payload);
    setActiveMotherId(result.mother_id);
    setMotherDashboard({ ...result.dashboard, is_newborn_mode: false });
    setAvailableMotherProfiles(getAvailableMotherProfiles());
    return result;
  }, []);

  const toggleNewbornMode = useCallback(
    async (nextValue) => {
      const targetId = motherDashboard?.mother?.id || activeMotherId;
      const updated = setMotherNewbornMode(targetId, nextValue);
      setMotherDashboard((prev) =>
        prev ? { ...prev, is_newborn_mode: updated } : prev
      );
      return updated;
    },
    [activeMotherId, motherDashboard?.mother?.id]
  );

  const addOfflinePatient = useCallback((record) => {
    const saved = queueChwOfflinePatient(record);
    setOfflineQueue(getChwOfflineQueue());
    return saved;
  }, []);

  const syncOfflineQueue = useCallback(async () => {
    const result = await syncChwPatients(getChwOfflineQueue());
    setOfflineQueue(getChwOfflineQueue());
    return result;
  }, []);

  const value = {
    language,
    setLanguage,
    toggleLanguage,
    theme,
    setTheme,
    toggleTheme,
    activeRole,
    setActiveRole,
    isOfflineMode,
    setIsOfflineMode,
    offlineQueue,
    addOfflinePatient,
    syncOfflineQueue,
    activeMotherId,
    motherDashboard,
    setMotherDashboard,
    refreshMotherDashboard,
    availableMotherProfiles,
    switchMotherProfile,
    loginReturningMother,
    completeMotherOnboarding,
    toggleNewbornMode,
    hasOnboardedMother: hasCustomOnboardedMother(),
    latestReferral,
    setLatestReferral,
    useMockData: USE_MOCK_DATA,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
