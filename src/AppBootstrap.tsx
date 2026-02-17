import React, { Component, ErrorInfo, ReactNode } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import { lightTheme, darkTheme } from './theme';
import { ColorModeProvider, useColorMode } from './theme/ColorModeContext';
import { EventsProvider } from './context/EventsContext';
import { EventColorsProvider } from './context/EventColorsContext';
import { SportsProvider } from './context/SportsContext';
import { FinancesProvider } from './context/FinancesContext';
import { StudentsProvider } from './context/StudentsContext';
import { DeadlinesProvider } from './context/DeadlinesContext';

const queryClient = new QueryClient();

class TopErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error: Error | null }> {
  state = { hasError: false, error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('TopErrorBoundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError && this.state.error) {
      return (
        <div style={{ padding: 24, maxWidth: 600, margin: '40px auto', fontFamily: 'sans-serif' }}>
          <h1 style={{ color: '#d32f2f' }}>Что-то пошло не так</h1>
          <pre style={{ background: '#f5f5f5', padding: 16, borderRadius: 8, overflow: 'auto', fontSize: 14 }}>
            {this.state.error.message}
          </pre>
          <button
            type="button"
            style={{ marginTop: 16, padding: '10px 20px', fontSize: 16, cursor: 'pointer' }}
            onClick={() => window.location.reload()}
          >
            Обновить страницу
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const Root = () => {
  const { mode } = useColorMode();

  return (
    <ThemeProvider theme={mode === 'dark' ? darkTheme : lightTheme}>
      <CssBaseline />
      <BrowserRouter>
        <EventColorsProvider>
          <EventsProvider>
            <StudentsProvider>
              <DeadlinesProvider>
                <SportsProvider>
                  <FinancesProvider>
                    <App />
                  </FinancesProvider>
                </SportsProvider>
              </DeadlinesProvider>
            </StudentsProvider>
          </EventsProvider>
        </EventColorsProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
};

export function mountApp(rootEl: HTMLElement) {
  ReactDOM.createRoot(rootEl).render(
    <TopErrorBoundary>
      <React.StrictMode>
        <QueryClientProvider client={queryClient}>
          <ColorModeProvider>
            <Root />
          </ColorModeProvider>
        </QueryClientProvider>
      </React.StrictMode>
    </TopErrorBoundary>
  );
}




