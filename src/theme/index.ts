import { createTheme } from '@mui/material/styles';

declare module '@mui/material/styles' {
  interface Palette {
    scheduleAccent: {
      main: string;
      contrastText: string;
    };
  }

  interface PaletteOptions {
    scheduleAccent?: {
      main: string;
      contrastText: string;
    };
  }
}

const commonOverrides = {
  typography: {
    fontFamily: '"Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    h1: { fontWeight: 600 },
    h2: { fontWeight: 600 },
    h3: { fontWeight: 600 }
  },
  shape: {
    borderRadius: 12
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          borderRadius: 999
        }
      }
    },
    MuiPaper: {
      defaultProps: {
        elevation: 0
      },
      styleOverrides: {
        root: {
          borderRadius: 16
        }
      }
    }
  }
};

export const lightTheme = createTheme({
  palette: {
    mode: 'light',
    background: {
      default: '#F8FAFC',
      paper: '#FFFFFF'
    },
    primary: {
      main: '#6366F1'
    },
    secondary: {
      main: '#8B5CF6'
    },
    scheduleAccent: {
      main: '#6366F1',
      contrastText: '#FFFFFF'
    }
  },
  ...commonOverrides
});

export const darkTheme = createTheme({
  palette: {
    mode: 'dark',
    background: {
      default: '#0F172A',
      paper: '#1E293B'
    },
    primary: {
      main: '#818CF8'
    },
    secondary: {
      main: '#A78BFA'
    },
    scheduleAccent: {
      main: '#818CF8',
      contrastText: '#FFFFFF'
    }
  },
  ...commonOverrides
});


