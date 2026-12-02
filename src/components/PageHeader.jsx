import { t as uiText, useLanguage } from '../i18n/language';
import { Box, Stack, Typography } from '@mui/material';

/** Reusable unobtrusive page heading. Main content always shares its left edge. */
export default function PageHeader({ title, subtitle, actions, action }) {
  useLanguage();

  const right = actions ?? action;
  return <Stack className="desktop-page-heading" direction={{ xs: 'column', md: 'row' }} alignItems={{ xs: 'stretch', md: 'center' }} justifyContent="space-between" gap={{ xs: 1, md: 1.8 }}
    sx={{ mb: 1, pb: .5, minWidth: 0 }}>
    <Box sx={{ minWidth: 0, flex: 1, borderLeft:'3px solid #A9C8B2', pl:1.15 }}>
      <Typography component="h1" sx={{ color: '#1E3A52', fontSize: '1.5rem', letterSpacing: -.55, fontWeight: 650, lineHeight: 1.3 }}>{uiText(title)}</Typography>

    </Box>
    {right && <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexShrink: 0, '& .MuiButton-root': { whiteSpace: 'nowrap' } }}>{right}</Box>}
  </Stack>;
}
