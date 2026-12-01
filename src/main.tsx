import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from './App';
import './styles.css';

const theme = createTheme({
  palette: {
    primary: { main: '#174f70' },
    background: { default: '#f4f6f8', paper: '#fff' },
    text: { primary: '#172d42', secondary: '#52677a' },
    divider: '#dbe4eb',
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    h3: { fontWeight: 750, letterSpacing: '-0.035em', fontSize: 'clamp(1.85rem, 5vw, 2.65rem)' },
    h5: { fontWeight: 730, letterSpacing: '-0.025em' },
    h6: { fontWeight: 700, fontSize: '1.125rem' },
    button: { textTransform: 'none', fontWeight: 700 },
  },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 16 } } },
    MuiTableCell: { styleOverrides: { head: { fontWeight: 700, color: '#405970' } } },
  },
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, staleTime: 1_000 },
    mutations: { retry: false },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <QueryClientProvider client={queryClient}>
        <BrowserRouter><App /></BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
