import { useCallback, useEffect, useState } from 'react';
import { fetchHealth, setAuthToken } from './api';
import type { AdvisorUser, HealthStatus } from './types';
import { LandingPage } from './components/LandingPage';
import { ClientTrackerPage } from './components/ClientTrackerPage';
import { AdvisorAuthPage } from './components/AdvisorAuthPage';
import { AdvisorDashboard } from './components/AdvisorDashboard';

type RouteView =
  | { kind: 'home' }
  | { kind: 'track'; code: string }
  | { kind: 'advisor' };

function parseLocation(pathname: string): RouteView {
  const trackMatch = pathname.match(/^\/suivi\/([^/]+)\/?$/i);
  if (trackMatch) {
    return { kind: 'track', code: decodeURIComponent(trackMatch[1]).toUpperCase() };
  }
  if (pathname.startsWith('/conseiller')) {
    return { kind: 'advisor' };
  }
  return { kind: 'home' };
}

export default function App() {
  const [route, setRoute] = useState<RouteView>(() => parseLocation(window.location.pathname));
  const [advisorUser, setAdvisorUser] = useState<AdvisorUser | null>(null);
  const [health, setHealth] = useState<HealthStatus>({
    databaseConfigured: false,
    databaseReady: false,
  });
  const [checkingHealth, setCheckingHealth] = useState(true);

  const checkHealth = useCallback(async () => {
    setCheckingHealth(true);
    try {
      const result = await fetchHealth();
      setHealth(result);
    } catch {
      setHealth({
        databaseConfigured: false,
        databaseReady: false,
        error: 'Serveur inaccessible.',
      });
    } finally {
      setCheckingHealth(false);
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseLocation(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(parseLocation(path));
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleLogout = () => {
    setAuthToken(null);
    setAdvisorUser(null);
    navigate('/');
  };

  if (route.kind === 'track') {
    return (
      <ClientTrackerPage
        trackingCode={route.code}
        health={health}
        onRetryHealth={checkHealth}
        checkingHealth={checkingHealth}
        onBackHome={() => navigate('/')}
      />
    );
  }

  if (route.kind === 'advisor') {
    if (!advisorUser || !health.databaseReady) {
      return (
        <AdvisorAuthPage
          health={health}
          checkingHealth={checkingHealth}
          onRetryHealth={checkHealth}
          onAuthenticated={(user) => setAdvisorUser(user)}
          onBackHome={() => navigate('/')}
        />
      );
    }
    return (
      <AdvisorDashboard
        user={advisorUser}
        onLogout={handleLogout}
        onOpenClientView={(code) => navigate(`/suivi/${encodeURIComponent(code)}`)}
        onBackHome={() => navigate('/')}
      />
    );
  }

  return (
    <LandingPage
      onLookupCode={(code) => navigate(`/suivi/${encodeURIComponent(code)}`)}
      onOpenAdvisor={() => navigate('/conseiller')}
    />
  );
}
