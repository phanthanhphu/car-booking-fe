import { createTheme } from '@mui/material/styles';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#2E5B7A', dark: '#1E3A52', light: '#7296AD', contrastText: '#FFFFFF' },
    secondary: { main: '#5C6B7A' },
    success: { main: '#237A50', contrastText: '#FFFFFF' },
    warning: { main: '#A86612' },
    error: { main: '#C0393F' },
    info: { main: '#2E6FA3' },
    background: { default: '#F5F7FA', paper: '#FFFFFF' },
    text: { primary: '#1F2D3D', secondary: '#5C6B7A' },
    divider: '#D9E1E8'
  },
  typography: {
    fontFamily: "'Inter var', Inter, ui-sans-serif, system-ui, sans-serif",
    h1: { fontWeight: 650, fontSize: '1.75rem', lineHeight: 1.22 },
    h2: { fontWeight: 650, fontSize: '1.5rem', lineHeight: 1.28 },
    h3: { fontWeight: 650, fontSize: '1.25rem', lineHeight: 1.32 },
    h4: { fontWeight: 650, fontSize: '1.125rem', lineHeight: 1.38 },
    h5: { fontWeight: 650, fontSize: '1rem', lineHeight: 1.45 },
    h6: { fontWeight: 650, fontSize: '0.875rem', lineHeight: 1.5 },
    body1: { fontSize: '0.875rem', lineHeight: 1.52 },
    body2: { fontSize: '0.8125rem', lineHeight: 1.5 },
    subtitle1: { fontSize: '0.875rem', fontWeight: 650, lineHeight: 1.45 },
    subtitle2: { fontSize: '0.75rem', fontWeight: 600, lineHeight: 1.5 },
    button: { fontSize: '0.8125rem', fontWeight: 650, textTransform: 'none' }
  },
  // Compact 4–6px corners throughout the application.
  shape: { borderRadius: 4 },
  components: {
    MuiButton: {
      styleOverrides: { root: { borderRadius: 5, boxShadow: 'none', minHeight: 34 } }
    },
    MuiPaper: { styleOverrides: { root: { borderRadius: 6, backgroundImage: 'none' } } },
    MuiCard: { styleOverrides: { root: { borderRadius: 6 } } },
    MuiChip: { styleOverrides: { root: { borderRadius: 5 } } },
    MuiAlert: { styleOverrides: { root: { borderRadius: 5 } } },
    MuiIconButton: { styleOverrides: { root: { borderRadius: 5 } } },
    MuiListItemButton: { styleOverrides: { root: { borderRadius: 5 } } },
    MuiMenu: { styleOverrides: { paper: { borderRadius: 6 } } },
    MuiPopover: { styleOverrides: { paper: { borderRadius: 6 } } },
    MuiTooltip: { styleOverrides: { tooltip: { borderRadius: 4 } } },
    MuiAutocomplete: { styleOverrides: { paper: { borderRadius: 6 } } },
    MuiSnackbarContent: { styleOverrides: { root: { borderRadius: 5 } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 6, boxShadow: '0 28px 85px rgba(18,43,78,.20)' } } },
    MuiTextField: { defaultProps: { variant: 'outlined' } },
    MuiOutlinedInput: { styleOverrides: { root: { borderRadius: '2px', backgroundColor: '#fff' }, notchedOutline: { borderRadius: 'inherit' } } },
    MuiTableCell: {
      styleOverrides: {
        head: { backgroundColor: '#F7F9FC', color: '#40566E', fontWeight: 600, fontSize: '0.78rem', borderColor: '#E7EDF4' },
        body: { color: '#2D4358', fontSize: '0.8125rem', borderColor: '#EEF2F6' }
      }
    }
  }
});

export default theme;
