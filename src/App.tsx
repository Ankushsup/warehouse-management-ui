import { lazy, Suspense, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Alert, Box, Button, Chip, Paper, Stack, TextField, Typography } from '@mui/material';
import WarehouseOutlined from '@mui/icons-material/WarehouseOutlined';
import GridViewOutlined from '@mui/icons-material/GridViewOutlined';
import BarChartOutlined from '@mui/icons-material/BarChartOutlined';
import DirectionsRailwayOutlined from '@mui/icons-material/DirectionsRailwayOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigate, NavLink, Route, Routes, useNavigate } from 'react-router';
import { api } from './api';
import type { Session } from './api';
import { ErrorNotice, Loading, POLL_INTERVAL } from './common';
import { Warehouse } from './Warehouse';
import { ShuttlePage } from './Shuttle';
import { UsersPage } from './Users';

const DashboardPage = lazy(() => import('./Dashboard'));
const SESSION_KEY = 'warehouse.session';

function readSession(): Session | null {
  try {
    const saved: Session | null = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null');
    return saved?.access && saved.user ? saved : null;
  } catch {
    return null;
  }
}

function Login({ onLogin, expired }: { onLogin: (session: Session) => void; expired: boolean }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const login = useMutation({ mutationFn: () => api.login(username.trim(), password), onSuccess: onLogin });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    login.mutate();
  }

  return (
    <div className="login-layout">
      <aside className="login-brand">
        <div className="login-brand-inner">
          <div className="brand-mark"><WarehouseOutlined /></div>
          <Typography component="p" className="login-brand-name">Warehouse Management</Typography>
          <div className="login-grid" aria-hidden="true">
            {Array.from({ length: 25 }, (_, index) => <span key={index} />)}
          </div>
        </div>
      </aside>
      <main className="login-main">
        <Paper className="login-card" elevation={0}>
          <Stack component="form" spacing={2.5} onSubmit={submit}>
            <div>
              <Typography component="h1" variant="h3">Sign in</Typography>
              <Typography color="text.secondary" sx={{ mt: 1 }}>Use your warehouse account to continue.</Typography>
            </div>
            {expired && <Alert severity="info">Your session ended. Sign in again to continue.</Alert>}
            {login.error && <ErrorNotice error={login.error} />}
            <TextField autoFocus label="Username" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} required />
            <TextField label="Password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required />
            <Button type="submit" variant="contained" size="large" disabled={login.isPending}>
              {login.isPending ? 'Signing in…' : 'Sign in'}
            </Button>
          </Stack>
        </Paper>
      </main>
    </div>
  );
}

export function App() {
  const [session, setSession] = useState(readSession);
  const [expired, setExpired] = useState(false);
  const navigate = useNavigate();
  const client = useQueryClient();
  const me = useQuery({
    queryKey: ['me', session?.access],
    queryFn: ({ signal }) => api.me(session!.access, signal),
    enabled: Boolean(session),
    refetchInterval: POLL_INTERVAL,
  });

  useEffect(() => {
    function onExpiration(event: Event) {
      if ((event as CustomEvent).detail !== session?.access) return;
      sessionStorage.removeItem(SESSION_KEY);
      client.clear();
      setSession(null);
      setExpired(true);
      navigate('/login', { replace: true });
    }
    window.addEventListener('session-expired', onExpiration);
    return () => window.removeEventListener('session-expired', onExpiration);
  }, [client, navigate, session?.access]);

  function signIn(next: Session) {
    client.clear();
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
    setSession(next);
    setExpired(false);
    navigate('/', { replace: true });
  }

  function signOut() {
    sessionStorage.removeItem(SESSION_KEY);
    client.clear();
    setSession(null);
    setExpired(false);
    navigate('/login', { replace: true });
  }

  if (!session) {
    return (
      <Routes>
        <Route path="/login" element={<Login onLogin={signIn} expired={expired} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  const user = me.data ?? session.user;
  const canOperate = user.role === 'admin' || user.role === 'technician';
  const canAudit = user.role === 'admin' || user.role === 'auditor';
  const canAdmin = user.role === 'admin';

  return (
    <>
      <header className="app-header">
        <div className="header-inner">
          <NavLink to="/" className="app-brand">
            <span className="brand-mark"><WarehouseOutlined fontSize="small" /></span>
            <span>Warehouse Management</span>
          </NavLink>
          <div className="header-account">
            <span className="header-username">{user.username}</span>
            <Chip size="small" label={user.role} className="role-chip" />
            <Button onClick={signOut} color="inherit" aria-label="Sign out" className="sign-out"><LogoutOutlined fontSize="small" /></Button>
          </div>
        </div>
      </header>
      <nav className="app-nav" aria-label="Main navigation">
        <div className="nav-inner">
          <NavLink to="/" end><GridViewOutlined />Map</NavLink>
          {canAudit && <NavLink to="/dashboard"><BarChartOutlined />Dashboard</NavLink>}
          <NavLink to="/shuttle"><DirectionsRailwayOutlined />Shuttle</NavLink>
          {canAdmin && <NavLink to="/users"><PeopleAltOutlined />Users</NavLink>}
        </div>
      </nav>
      <Box component="main" className="main-content">
        <Routes>
          <Route path="/" element={<Warehouse token={session.access} canOperate={canOperate} />} />
          <Route path="/dashboard" element={canAudit ? <Suspense fallback={<Loading />}><DashboardPage token={session.access} /></Suspense> : <Navigate to="/" replace />} />
          <Route path="/shuttle" element={<ShuttlePage token={session.access} />} />
          <Route path="/users" element={canAdmin ? <UsersPage token={session.access} currentUser={user} /> : <Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Box>
    </>
  );
}
