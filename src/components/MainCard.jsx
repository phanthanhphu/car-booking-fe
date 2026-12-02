import { useLanguage } from '../i18n/language';
import { Paper } from '@mui/material';

export default function MainCard({ children, sx = {}, content = true }) {
  useLanguage();

  return (
    <Paper
      elevation={0}
      sx={{
        border: '1px solid #D9E1E8',
        borderRadius: '4px',
        bgcolor: '#FFFFFF',
        overflow: 'hidden',
        boxShadow: 'none',
        ...(content ? { p: 1 } : {}),
        ...sx
      }}
    >
      {children}
    </Paper>
  );
}
