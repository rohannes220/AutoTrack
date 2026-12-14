import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import CustomerPortal from './pages/CustomerPortal.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import LoginPage from './pages/LoginPage.jsx';

function Shell() {
  const { session, login, logout } = useAuth();

  return (
    <main>
      <header className="app-header">
        <h1>AutoTrack</h1>
        {session && (
          <div className="session">
            <span>
              Signed in as {session.name} ({session.role})
            </span>
            <button type="button" onClick={logout}>
              Log out
            </button>
          </div>
        )}
      </header>
      {!session && <LoginPage onLogin={login} />}
      {session?.role === 'mechanic' && <DashboardPage />}
      {session?.role === 'customer' && <CustomerPortal />}
    </main>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
