import { formatDateTime } from '../utils/date.js';
import { t as uiText, useLanguage, paginationText, paginationAria } from '../i18n/language';
import { PAGE_SIZES, paginate } from './pagination';
import { readRecipientList, persistRecipientList } from './recipientList';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRealtimeRefresh } from './useRealtimeRefresh';
import {
  Alert, Box, Button, Card, Chip, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogTitle, Divider, FormControlLabel, Grid, IconButton, MenuItem, Paper,
  Snackbar, Stack, Switch, Tab, Table, TableBody, TableCell, TableContainer,
  TableHead, TablePagination, TableRow, Tabs, TextField, Tooltip, Typography
} from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import MarkEmailReadOutlined from '@mui/icons-material/MarkEmailReadOutlined';
import NotificationsActiveOutlined from '@mui/icons-material/NotificationsActiveOutlined';
import OutboxOutlined from '@mui/icons-material/OutboxOutlined';
import PreviewOutlined from '@mui/icons-material/PreviewOutlined';
import RefreshOutlined from '@mui/icons-material/RefreshOutlined';
import SaveOutlined from '@mui/icons-material/SaveOutlined';
import SendOutlined from '@mui/icons-material/SendOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import { CarHelp, carApi } from './CarShared';
import CarEmailTemplates from './CarEmailTemplates';
const api = Object.fromEntries(['get','put','post','delete'].map(method=>[method,async(path,body)=>({data:await carApi[method](path,body)})]));
const errorMessage = e => e?.message || 'Unable to complete request.';
import PageHeader from '../components/PageHeader';
import ConfirmDialog from '../components/ConfirmDialog';

const BASE = '/admin/mail';
const emailPattern = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const EVENT_INFO = [
  { id: 'READY_TO_ASSIGN', label: 'Car assignment required', subtitle: 'Admin must assign a car and driver' },
  { id: 'PROPOSAL_ACCEPTED', label: 'Proposed time accepted', subtitle: 'Requester accepted the alternative time' },
  { id: 'PROPOSAL_DECLINED', label: 'Proposed time declined', subtitle: 'Admin needs another option' },
  { id: 'CANCELLED_ADMIN', label: 'Car request cancelled', subtitle: 'Request cancelled; other shared passengers may remain' }
];
const EMPTY_SENDER = { id: null, email: '', displayName: 'Car Booking System', enabled: true,
  smtpUsername: '', smtpPassword: '', smtpHost: '', smtpPort: '587', smtpSecurity: 'STARTTLS' };
const EMPTY_RULES = {REQUEST_CREATED_ADMIN:false,REJECTED_ADMIN:false,...Object.fromEntries(EVENT_INFO.map(e=>[e.id,true]))};
const panelSx = { border: '1px solid #D9E1E8', boxShadow: 'none', borderRadius: '4px', p: 1, bgcolor: '#fff' };
const muted = { color: '#5C6B7A', fontSize: '.78rem' };
const heading = { color: '#1A3857', fontWeight: 650, fontSize: '1rem' };
const sectionHeader = (title, description, action) => (
  <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.3} alignItems={{ xs: 'stretch', sm: 'center' }} justifyContent="space-between" sx={{ mb: .75 }}>
    <Box><Typography sx={heading}>{uiText(title)}</Typography>{title==='Email delivery history'&&<Typography sx={muted}>{uiText("100 most recent emails")}</Typography>}</Box>
    {action}
  </Stack>
);

export default function CarEmailPage() {
  useLanguage();

  const [tab, setTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [status, setStatus] = useState(null);
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [websiteUrlSaved, setWebsiteUrlSaved] = useState('');
  const [websiteLinkSupported, setWebsiteLinkSupported] = useState(null);
  const [senders, setSenders] = useState([]);
  const [recipients, setRecipients] = useState([]);
  const [recipientSaved, setRecipientSaved] = useState([]);
  const [recipientLoaded, setRecipientLoaded] = useState(false);
  const [rules, setRules] = useState(EMPTY_RULES);
  const [rulesSaved, setRulesSaved] = useState(EMPTY_RULES);
  const [outbox, setOutbox] = useState([]);
  const [outboxPage,setOutboxPage]=useState(0), [outboxSize,setOutboxSize]=useState(10);
  const outboxView=paginate(outbox,outboxPage,outboxSize);
  const [senderEditor, setSenderEditor] = useState(null);
  const [testDialog, setTestDialog] = useState(false);
  const [deletingSender, setDeletingSender] = useState(null);
  const [testRecipient, setTestRecipient] = useState('');
  const [testSender, setTestSender] = useState('');
  const [recipientDialog, setRecipientDialog] = useState(null);
  const [recipientForm, setRecipientForm] = useState({ email: '', name: '', enabled: true });
  const blockedRef=useRef(false), reloadRevision=useRef(0);
  const reload = useCallback(async (background=false) => {
    const revision=++reloadRevision.current;
    // /website-link was added later than the original mail-management APIs.
    // A 404 from an older backend must never make all existing SMTP/recipient/rule
    // data disappear from the page. Only the optional URL feature is unavailable.
    const websiteRequest = api.get(`${BASE}/website-link`)
      .then(response => ({ supported: true, response }))
      .catch(err => {
        if ((err?.status ?? err?.response?.status) === 404) return { supported: false, response: null };
        throw err; // Do not hide 401, 403, network failures or 500s.
      });
    const [statusRes, senderRes, recipientRes, rulesRes, outboxRes, websiteResult] = await Promise.all([
      api.get(`${BASE}/status`), api.get(`${BASE}/senders`), api.get(`${BASE}/admin-recipients`),
      api.get(`${BASE}/car-notification-rules`), api.get(`${BASE}/outbox`), websiteRequest
    ]);
    if(revision!==reloadRevision.current)return;
    if(background&&blockedRef.current){setOutbox(outboxRes.data||[]);return;}
    setWebsiteLinkSupported(websiteResult.supported);
    if (websiteResult.supported) {
      const savedWebsiteUrl = websiteResult.response.data?.url || '';
      setWebsiteUrl(savedWebsiteUrl);
      setWebsiteUrlSaved(savedWebsiteUrl);
    }
    setStatus(statusRes.data);
    setSenders(senderRes.data || []);
    const loadedRecipients = readRecipientList(recipientRes.data);
    setRecipients(loadedRecipients); setRecipientSaved(loadedRecipients); setRecipientLoaded(true);
    const loadedRules = rulesRes.data || EMPTY_RULES;
    setRules(loadedRules); setRulesSaved(loadedRules);
    setOutbox(outboxRes.data || []);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    reload().catch(e => { if (active) setError(errorMessage(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload]);
  const execute = async (key, action, success = 'Saved successfully') => {
    if (busy) return;
    setBusy(key); setError('');
    try { await action(); await reload(); setToast(success); return true; }
    catch (e) { setError(errorMessage(e)); return false; }
    finally { setBusy(''); }
  };

  const startEditSender = sender => setSenderEditor(sender
    ? { ...sender, smtpPassword: '', smtpPort: String(sender.smtpPort) }
    : { ...EMPTY_SENDER, smtpHost: status?.smtpGatewayHost || EMPTY_SENDER.smtpHost,
        smtpPort: String(status?.smtpGatewayPort || EMPTY_SENDER.smtpPort),
        smtpSecurity: status?.smtpGatewaySecurity || EMPTY_SENDER.smtpSecurity });

  const saveSender = async () => {
    if (!senderEditor) return;
    if (!emailPattern.test(senderEditor.email.trim()) || !senderEditor.smtpUsername.trim() ||
      !senderEditor.displayName.trim() || !senderEditor.smtpHost.trim() ||
      !Number.isInteger(Number(senderEditor.smtpPort)) || Number(senderEditor.smtpPort) < 1 || Number(senderEditor.smtpPort) > 65535 ||
      (!senderEditor.id && !senderEditor.smtpPassword.trim())) {
      setError('Check the email, server, port and password fields before saving.'); return;
    }
    const body = { ...senderEditor, smtpPort: Number(senderEditor.smtpPort) };
    const ok = await execute('sender', async () => {
      if (senderEditor.id) await api.put(`${BASE}/senders/${senderEditor.id}`, body);
      else {
        const { data } = await api.post(`${BASE}/senders`, body);
        if (!senders.some(s => s.defaultSender)) await api.put(`${BASE}/default-sender`, { senderId: data.id });
      }
    }, 'SMTP sender saved');
    if (ok) setSenderEditor(null);
  };

  const saveRecipient = () => {
    const email = recipientForm.email.trim().toLowerCase();
    if (!emailPattern.test(email)) { setError('Enter a valid recipient email address.'); return; }
    if (recipients.some((r, index) => r.email.toLowerCase() === email && index !== recipientDialog)) {
      setError('This email is already in the recipient list.'); return;
    }
    const value = { email, name: recipientForm.name.trim(), enabled: Boolean(recipientForm.enabled) };
    setRecipients(list => recipientDialog === -1 ? [...list, value] : list.map((r, i) => i === recipientDialog ? value : r));
    setRecipientDialog(null); setError('');
  };
  const activeCount = recipients.filter(x => x.enabled).length;
  const recipientsDirty = JSON.stringify(recipients) !== JSON.stringify(recipientSaved);
  const saveRecipients = async () => {
    if (busy || !recipientLoaded || !recipientsDirty) return;
    setBusy('recipients'); setError('');
    try {
      const saved = await persistRecipientList(api, `${BASE}/admin-recipients`, recipients);
      setRecipients(saved); setRecipientSaved(saved); setToast('Recipient list saved');
    } catch (e) { setError(errorMessage(e)); }
    finally { setBusy(''); }
  };
  const rulesDirty = JSON.stringify(rules) !== JSON.stringify(rulesSaved);
  const websiteUrlDirty = websiteUrl.trim() !== websiteUrlSaved;
  blockedRef.current=loading||Boolean(busy||senderEditor||recipientDialog!==null||testDialog||recipientsDirty||rulesDirty||websiteUrlDirty);
  useRealtimeRefresh(()=>reload(true).catch(e=>setError(errorMessage(e))),{pause:blockedRef.current,types:['MAIL_CONFIG_CHANGED','MAIL_OUTBOX_CHANGED']});
  const websiteUrlValid = (() => {
    if (!websiteUrl.trim()) return true; // Clearing the URL disables new email links.
    try {
      const u = new URL(websiteUrl.trim());
      return ['http:', 'https:'].includes(u.protocol) && Boolean(u.hostname) && !u.username && !u.password && !u.search && !u.hash;
    } catch { return false; }
  })();
  const defaultSender = senders.find(x => x.defaultSender);
  const readySenders = senders.filter(x => x.enabled && x.hasPassword);
  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}><CircularProgress size={30} /></Box>;
  return <Box className="desktop-workspace">
    <PageHeader title={uiText("Email Management")} subtitle={uiText("Configure sender accounts, notification recipients, rules and delivery history")}
      action={<Button variant="outlined" startIcon={<RefreshOutlined />} onClick={() => execute('reload', async () => {}, 'Information refreshed')} disabled={Boolean(busy) || recipientsDirty}>{uiText("Refresh")}</Button>} />
    {error && <Alert severity="error" onClose={() => setError('')} sx={{ mb: 1 }}>{uiText(error)}</Alert>}
    {websiteLinkSupported === false && <Alert severity="warning" sx={{ mb: 1 }}>{uiText("Update the Backend to enable Website URL links. Existing email settings are unchanged.")}</Alert>}
    <Paper sx={{ border: '1px solid #D9E1E8', borderRadius: '4px', overflow: 'hidden', mb: .5 }}>
      <Tabs value={tab} onChange={(_, v) => { if (!recipientsDirty && !busy) setTab(v); }} variant="scrollable" scrollButtons="auto"
        sx={{ bgcolor: '#fff', minHeight: 36, '& .MuiTab-root': { textTransform: 'none', fontWeight: 700, fontSize: '.78rem', minHeight: 36, py: .4 } }}>
        <Tab icon={<SettingsOutlined fontSize="small" />} iconPosition="start" label={uiText("SMTP Settings")} disabled={recipientsDirty || Boolean(busy)} />
        <Tab icon={<MarkEmailReadOutlined fontSize="small" />} iconPosition="start" label={uiText("Admin Recipients")} />
        <Tab icon={<NotificationsActiveOutlined fontSize="small" />} iconPosition="start" label={uiText("Notification Rules")} disabled={recipientsDirty || Boolean(busy)} />
        <Tab icon={<PreviewOutlined fontSize="small" />} iconPosition="start" label={uiText("Email Templates")} disabled={recipientsDirty || Boolean(busy)} />
        <Tab icon={<HistoryRounded fontSize="small" />} iconPosition="start" label={uiText("Email History")} disabled={recipientsDirty || Boolean(busy)} />
      </Tabs>
    </Paper>

    {tab === 0 && <Paper className="desktop-data-body" sx={panelSx}>
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between" gap={1} sx={{ mb: 1.5 }}>
        <Stack direction="row" alignItems="center" gap={1.2} flexWrap="wrap">
          <Typography sx={heading}>{uiText("Email service")}</Typography>
          <Chip size="small" color={status?.enabled ? 'success' : 'default'} label={status?.enabled ? uiText("Enabled") : uiText("Disabled")} />
          
        </Stack>
        <FormControlLabel sx={{ mr: 0 }} control={<Switch size="small" checked={Boolean(status?.enabled)} disabled={Boolean(busy) || (!status?.smtpCredentialsConfigured && !status?.enabled)}
          onChange={(_, enabled) => execute('toggle', () => api.put(`${BASE}/settings`, { enabled }), enabled ? 'Mail notifications enabled' : 'Mail notifications disabled')} />} label={<Typography fontSize=".8rem">{uiText("Send notifications")}</Typography>} />
      </Stack>
      {!status?.encryptionKeyConfigured && <Alert severity="warning" sx={{ mb: 1.5 }}>{uiText("SMTP encryption key unavailable. Configure MAIL_CREDENTIALS_KEY or the protected key file.")}</Alert>}
      <Divider sx={{ my: 1 }} />
      {sectionHeader('SMTP sender accounts', 'Mailboxes used to send car booking notifications',
        <Button size="small" startIcon={<AddRounded />} variant="contained" disabled={Boolean(busy)} onClick={() => startEditSender(null)}>{uiText("Add sender")}</Button>)}
      <TableContainer><Table size="small"><TableHead><TableRow>
        <TableCell className="table-row-number" align="center" scope="col">{uiText("No.")}</TableCell>
        {[uiText("Sender address"), uiText("SMTP gateway"), uiText("Security"), uiText("Status"), uiText("Actions")].map(h => <TableCell key={h} className={h===uiText("Status")?"table-status-column":undefined} sx={{ fontWeight: 650, color: '#60748A', bgcolor: '#F7F9FC', py: .4, ...(h===uiText('Actions')||h===uiText('Status')?{width:'1%',whiteSpace:'nowrap'}:{}) }}>{h}</TableCell>)}
      </TableRow></TableHead><TableBody>
        {senders.length === 0 ? <TableRow><TableCell colSpan={6} sx={{ py: 3, textAlign: 'center', color: '#8190A0' }}>{uiText("No SMTP sender configured.")}</TableCell></TableRow> :
          senders.map((s,index) => <TableRow key={s.id} hover>
            <TableCell className="table-row-number" align="center">{index + 1}</TableCell>
            <TableCell><Typography fontWeight={650} fontSize=".78rem">{s.email}</Typography><Typography sx={{ ...muted, fontSize: '.7rem' }}>{s.displayName}{s.defaultSender ? uiText(" · Default sender") : ''}</Typography></TableCell>
            <TableCell sx={{ fontSize: '.76rem' }}>{s.smtpHost}:{s.smtpPort}</TableCell>
            <TableCell><Chip label={s.smtpSecurity} size="small" variant="outlined" /></TableCell>
            <TableCell className="table-status-column"><Chip label={s.enabled && s.hasPassword ? uiText("Ready") : uiText("Disabled")} color={s.enabled && s.hasPassword ? 'success' : 'default'} size="small" /></TableCell>
            <TableCell><Stack direction="row" gap={.5} alignItems="center">
              <Tooltip title={uiText("Edit")}><IconButton size="small" onClick={() => startEditSender(s)}><EditOutlined fontSize="small" /></IconButton></Tooltip>
              {!s.defaultSender && <Button size="small" onClick={() => execute('default', () => api.put(`${BASE}/default-sender`, { senderId: s.id }), 'Default sender changed')} disabled={Boolean(busy) || !s.enabled}>{uiText("Set default")}</Button>}
              {!s.defaultSender && <Tooltip title={uiText("Delete sender")}><IconButton size="small" color="error" disabled={Boolean(busy)} onClick={() => setDeletingSender(s)}><DeleteOutlineRounded fontSize="small" /></IconButton></Tooltip>}
            </Stack></TableCell>
          </TableRow>)}
      </TableBody></Table></TableContainer>
      <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center" sx={{ mt: 1.2 }}>
        <Button size="small" variant="outlined" startIcon={<CheckCircleOutlineRounded />} disabled={!defaultSender?.enabled || !defaultSender?.hasPassword || Boolean(busy)}
          onClick={() => execute('connection', () => api.post(`${BASE}/connection-test`, { senderId: defaultSender.id }), 'SMTP connection and authentication successful')}>{uiText("Test connection")}</Button>
        <Button size="small" variant="outlined" startIcon={<SendOutlined />} disabled={!readySenders.length || !status?.enabled || Boolean(busy)}
          onClick={() => { setTestSender(defaultSender?.id || readySenders[0].id); setTestDialog(true); }}>{uiText("Send test email")}</Button>
        <Typography sx={{ ...muted, ml: { sm: 1 } }}>{"" + uiText("Default:") + " "}{status?.smtpGatewayHost}:{status?.smtpGatewayPort} ({status?.smtpGatewaySecurity})</Typography>
      </Stack>
      <Divider sx={{ my: 1 }} />
      <Stack direction={{ xs: 'column', md: 'row' }} gap={1.5} alignItems={{ xs: 'stretch', md: 'center' }}>
        <Box sx={{ minWidth: { md: 195 } }}>
          <Typography sx={heading}>{uiText("Website URL for emails")}</Typography>
        </Box>
        <TextField size="small" fullWidth label={uiText("Car Booking website")} placeholder="https://carbooking.company.com"
          value={websiteUrl} onChange={e => setWebsiteUrl(e.target.value)} disabled={websiteLinkSupported === false} 
          inputProps={{ maxLength: 2048 }} />
        <Stack direction="row" gap={1} sx={{ alignSelf: { md: 'flex-start' }, pt: { md: .2 } }}>
          <Button size="small" variant="outlined" onClick={() => setWebsiteUrl(window.location.origin)} disabled={Boolean(busy) || websiteLinkSupported === false}>{uiText("Use this site")}</Button>
          <CarHelp text="Use a URL reachable by recipients. localhost works only on your PC."/><Button size="small" variant="contained" startIcon={<SaveOutlined />} disabled={!websiteUrlDirty || !websiteUrlValid || Boolean(busy) || websiteLinkSupported === false}
            onClick={() => execute('website', () => api.put(`${BASE}/website-link`, { url: websiteUrl.trim() }), 'Website link saved for future emails')}>{uiText("Save URL")}</Button>
        </Stack>
      </Stack>
      {websiteLinkSupported !== false && !websiteUrlSaved && <Alert severity="info" sx={{ mt: 1 }}>{uiText("Save Website URL to enable email links.")}</Alert>}
    </Paper>}

    {tab === 1 && <Paper className="desktop-workspace" sx={panelSx}>
      {sectionHeader('Admin notification recipients', 'Choose additional recipients for car dispatch notifications',
        <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap" justifyContent="flex-end" sx={{ flexShrink: 0 }}>
          <Button variant="outlined" startIcon={<AddRounded />} disabled={!recipientLoaded || Boolean(busy) || recipients.length >= 30} onClick={() => { setError(''); setRecipientDialog(-1); setRecipientForm({ email: '', name: '', enabled: true }); }}>{uiText("Add email")}</Button>
          <Button variant="text" disabled={!recipientsDirty || Boolean(busy)} onClick={() => { setRecipients(recipientSaved); setError(''); }}>{uiText("Discard")}</Button>
          <Button startIcon={<SaveOutlined />} variant="contained" disabled={!recipientLoaded || !recipientsDirty || Boolean(busy)} onClick={saveRecipients}>{uiText(busy === 'recipients' ? 'Saving...' : 'Save recipients')}</Button>
        </Stack>)}
      <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: .75, flexShrink: 0 }}>
        <Typography sx={muted}>{activeCount}{" " + uiText("of") + " "}{recipients.length} {uiText("enabled")}</Typography>
        {recipientsDirty && <Chip size="small" color="warning" variant="outlined" label={uiText("Unsaved changes")} />}
      </Stack>

      <TableContainer className="desktop-data-body"><Table stickyHeader size="small"><TableHead><TableRow>
        <TableCell className="table-row-number" align="center" scope="col">{uiText("No.")}</TableCell>
        <TableCell sx={{ fontWeight: 650, bgcolor: '#F7F9FC' }}>{uiText("Email address")}</TableCell>
        <TableCell sx={{ fontWeight: 650, bgcolor: '#F7F9FC' }}>{uiText("Name / Department")}</TableCell>
        <TableCell align="center" sx={{ fontWeight: 650, bgcolor: '#F7F9FC' }}><Tooltip title={uiText("Enabled recipients do not need manager approval for their own car requests. Save the list to apply changes.")}><Box component="span" tabIndex={0}>{uiText("Mail / approval exemption")}</Box></Tooltip></TableCell>
        <TableCell align="center" sx={{ fontWeight: 650, bgcolor: '#F7F9FC', width:'1%',whiteSpace:'nowrap' }}>{uiText("Action")}</TableCell>
      </TableRow></TableHead><TableBody>
        {recipients.length === 0 ? <TableRow><TableCell colSpan={5} align="center" sx={{ py: 5, color: '#8190A0' }}>{uiText("No recipients")}</TableCell></TableRow> :
          recipients.map((r, idx) => <TableRow key={r.email} hover>
            <TableCell className="table-row-number" align="center">{idx + 1}</TableCell>
            <TableCell><Typography fontSize=".8rem" fontWeight={700}>{r.email}</Typography></TableCell>
            <TableCell><Typography fontSize=".76rem" color="text.secondary">{r.name || '—'}</Typography></TableCell>
            <TableCell align="center"><Switch size="small" checked={Boolean(r.enabled)} disabled={Boolean(busy)} onChange={(_, v) => setRecipients(list => list.map((x, i) => i === idx ? { ...x, enabled: v } : x))} /></TableCell>
            <TableCell align="center"><Tooltip title={uiText("Edit")}><IconButton size="small" disabled={Boolean(busy)} onClick={() => { setError(''); setRecipientDialog(idx); setRecipientForm({ ...r }); }}><EditOutlined fontSize="small" /></IconButton></Tooltip>
              <Tooltip title={uiText("Remove")}><IconButton color="error" size="small" disabled={Boolean(busy)} onClick={() => setRecipients(list => list.filter((_, i) => i !== idx))}><DeleteOutlineRounded fontSize="small" /></IconButton></Tooltip></TableCell>
          </TableRow>)}
      </TableBody></Table></TableContainer>

    </Paper>}

    {tab === 2 && <Paper className="desktop-workspace" sx={panelSx}>
      {sectionHeader('Notification rules', 'Choose which car dispatch events also notify extra Admin recipients')}
      <TableContainer className="desktop-data-body"><Table stickyHeader><TableHead><TableRow>
        <TableCell className="table-row-number" align="center" scope="col">{uiText("No.")}</TableCell>
        <TableCell sx={{ fontWeight: 650, bgcolor: '#F7F9FC' }}>{uiText("Booking event")}</TableCell>
        <TableCell align="center" sx={{ fontWeight: 650, bgcolor: '#F7F9FC' }}>{uiText("Registered Admins / Car Booking Managers")}</TableCell>
        <TableCell align="center" sx={{ fontWeight: 650, bgcolor: '#F7F9FC' }}>{uiText("Additional recipients")}</TableCell>
      </TableRow></TableHead><TableBody>
        {EVENT_INFO.map((e,index) => <TableRow key={e.id}>
          <TableCell className="table-row-number" align="center">{index + 1}</TableCell>
          <TableCell><Typography fontWeight={700} fontSize=".8rem">{uiText(e.label)}</Typography><CarHelp text={e.subtitle}/></TableCell>
          <TableCell align="center"><Chip size="small" icon={<CheckCircleOutlineRounded />} color="success" variant="outlined" label={uiText("Always")} /></TableCell>
          <TableCell align="center"><Switch checked={Boolean(rules[e.id])} onChange={(_, v) => setRules(prev => ({ ...prev, [e.id]: v }))} /></TableCell>
        </TableRow>)}
      </TableBody></Table></TableContainer>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2} sx={{ mt: .75,pt:.5,borderTop:'1px solid',borderColor:'divider',flexShrink:0 }}>
        <CarHelp text="Rules apply to additional Admin recipients only."/>
        <Button variant="contained" startIcon={<SaveOutlined />} disabled={!rulesDirty || Boolean(busy)} onClick={() => execute('rules', () => api.put(`${BASE}/car-notification-rules`, rules), 'Notification rules saved')}>{uiText("Save rules")}</Button>
      </Stack>
    </Paper>}

    {tab === 3 && <Box className="desktop-workspace">{!websiteUrlSaved && <Alert severity="warning" sx={{mb:.5}}>{uiText("Set Website URL in SMTP Settings to enable email links.")}</Alert>}<CarEmailTemplates/></Box>}

    {tab === 4 && <Paper className="desktop-workspace" sx={panelSx}>
      {sectionHeader('Email delivery history', '100 most recent queued, delivered and failed emails',
        <Stack direction="row" gap={1}>
          <Button startIcon={<RefreshOutlined />} size="small" variant="outlined" disabled={Boolean(busy)} onClick={() => execute('reload', async () => {}, 'History refreshed')}>{uiText("Refresh")}</Button>
          <Button startIcon={<OutboxOutlined />} size="small" variant="contained" disabled={!status?.enabled || Boolean(busy)} onClick={() => execute('process', () => api.post(`${BASE}/outbox/process`), 'Delivery worker processed queued messages')}>{uiText("Process queue")}</Button>
        </Stack>)}
      <TableContainer className="desktop-data-body"><Table stickyHeader size="small"><TableHead><TableRow>
        <TableCell className="table-row-number" align="center" scope="col">{uiText("No.")}</TableCell>
        {[uiText("Created at"), uiText("Event"), uiText("Recipient"), uiText("Subject"), uiText("Status"), uiText("Attempts"), uiText("Action")].map(h => <TableCell sx={{ fontWeight: 650, bgcolor: '#F7F9FC', ...([uiText('Action'),uiText('Status'),uiText('Attempts')].includes(h)?{width:'1%',whiteSpace:'nowrap'}:{}) }} key={h} className={h===uiText("Status")?"table-status-column":undefined}>{h}</TableCell>)}
      </TableRow></TableHead><TableBody>
        {outbox.length === 0 ? <TableRow><TableCell colSpan={8} align="center" sx={{ py: 5, color: '#8190A0' }}>{uiText("No delivery events yet.")}</TableCell></TableRow> :
          outboxView.rows.map((m,index) => <TableRow key={m.id} hover>
            <TableCell className="table-row-number" align="center">{outboxView.page * outboxSize + index + 1}</TableCell>
            <TableCell sx={{ whiteSpace: 'nowrap', fontSize: '.78rem' }}>{m.createdAt ? formatDateTime(m.createdAt) : '—'}</TableCell>
            <TableCell><Chip size="small" label={uiText(m.eventType)} variant="outlined" /></TableCell>
            <TableCell sx={{ fontSize: '.75rem' }}>{m.recipientEmail}</TableCell>
            <TableCell sx={{ minWidth: 190 }}><Tooltip title={m.subject || ''}><Typography fontSize=".73rem" noWrap sx={{ maxWidth: 265 }}>{m.subject}</Typography></Tooltip></TableCell>
            <TableCell className="table-status-column"><Tooltip title={m.lastError || ''}><Chip size="small" label={uiText(m.status)} color={m.status === 'SENT' ? 'success' : m.status === 'FAILED' ? 'error' : m.status === 'RETRY' ? 'warning' : 'default'} /></Tooltip></TableCell>
            <TableCell align="center">{m.attempts}</TableCell>
            <TableCell>{m.status === 'FAILED' && <Button size="small" disabled={Boolean(busy)} onClick={() => execute('retry', () => api.post(`${BASE}/outbox/${m.id}/retry`), 'Email queued for retry')}>{uiText("Retry")}</Button>}</TableCell>
          </TableRow>)}
      </TableBody></Table></TableContainer>
      <TablePagination labelRowsPerPage={uiText("Rows per page")} labelDisplayedRows={paginationText} getItemAriaLabel={paginationAria} component="div" count={outboxView.count} page={outboxView.page} rowsPerPage={outboxSize} rowsPerPageOptions={PAGE_SIZES} onPageChange={(_,v)=>setOutboxPage(v)} onRowsPerPageChange={e=>{setOutboxSize(Number(e.target.value));setOutboxPage(0);}} showFirstButton showLastButton disabled={Boolean(busy)}/>
      <Typography sx={{ ...muted, mt: 1.5 }}>{uiText("Email delivery status indicates SMTP acceptance, not confirmation the message reached the recipient's inbox.")}</Typography>
    </Paper>}

    <Dialog fullWidth maxWidth="sm" open={Boolean(senderEditor)} onClose={() => !busy && setSenderEditor(null)}>
      <DialogTitle sx={heading}>{senderEditor?.id ? uiText("Edit SMTP sender") : uiText("Add SMTP sender")}</DialogTitle>
      {senderEditor && <DialogContent dividers><Grid container spacing={2} sx={{ pt: .5 }}>
        <Grid item xs={12}><TextField fullWidth required label={uiText("Sender email (From)")} type="email" value={senderEditor.email} onChange={e => setSenderEditor(s => ({ ...s, email: e.target.value }))} /></Grid>
        <Grid item xs={12}><TextField fullWidth required label={uiText("Display name")} value={senderEditor.displayName} onChange={e => setSenderEditor(s => ({ ...s, displayName: e.target.value }))} /></Grid>
        <Grid item xs={12} sm={8}><TextField fullWidth required label={uiText("SMTP server")} value={senderEditor.smtpHost} onChange={e => setSenderEditor(s => ({ ...s, smtpHost: e.target.value }))} /></Grid>
        <Grid item xs={12} sm={4}><TextField fullWidth required label={uiText("SMTP port")} type="number" value={senderEditor.smtpPort} onChange={e => setSenderEditor(s => ({ ...s, smtpPort: e.target.value }))} /></Grid>
        <Grid item xs={12} sm={6}><TextField select fullWidth label={uiText("Encryption")} value={senderEditor.smtpSecurity} onChange={e => setSenderEditor(s => ({ ...s, smtpSecurity: e.target.value }))}>
          <MenuItem value="STARTTLS">STARTTLS</MenuItem><MenuItem value="SSL_TLS">SSL/TLS</MenuItem>
        </TextField></Grid>
        <Grid item xs={12} sm={6}><Box sx={{ pl: 1, pt: .5 }}><FormControlLabel label={uiText("Enabled")} control={<Switch checked={senderEditor.enabled} onChange={(_, v) => setSenderEditor(s => ({ ...s, enabled: v }))} />} /></Box></Grid>
        <Grid item xs={12}><TextField fullWidth required label={uiText("SMTP username")} autoComplete="off" value={senderEditor.smtpUsername} onChange={e => setSenderEditor(s => ({ ...s, smtpUsername: e.target.value }))} /></Grid>
        <Grid item xs={12}><TextField fullWidth type="password" autoComplete="new-password" required={!senderEditor.id} label={senderEditor.id ? uiText("New password (leave blank to keep existing)") : uiText("SMTP password")}
          value={senderEditor.smtpPassword} onChange={e => setSenderEditor(s => ({ ...s, smtpPassword: e.target.value }))} /></Grid>
      </Grid><CarHelp text="SMTP credentials are encrypted server-side; your password is never returned to the browser. TLS is required."/></DialogContent>}
      <DialogActions sx={{ p: 2 }}><Button onClick={() => setSenderEditor(null)} disabled={Boolean(busy)}>{uiText("Cancel")}</Button>
        <Button variant="contained" startIcon={<SaveOutlined />} disabled={Boolean(busy)} onClick={saveSender}>{busy === 'sender' ? uiText("Saving...") : uiText("Save sender")}</Button></DialogActions>
    </Dialog>

    <Dialog open={recipientDialog !== null} onClose={() => setRecipientDialog(null)} fullWidth maxWidth="xs">
      <DialogTitle sx={heading}>{recipientDialog === -1 ? uiText("Add admin email") : uiText("Edit admin email")}</DialogTitle>
      <DialogContent dividers><Stack gap={2} sx={{ pt: .5 }}>
        {error && <Alert severity="error">{uiText(error)}</Alert>}
        <TextField fullWidth autoFocus label={uiText("Email address")} type="email" value={recipientForm.email} onChange={e => setRecipientForm(f => ({ ...f, email: e.target.value }))} />
        <TextField fullWidth label={uiText("Name / Department (optional)")} value={recipientForm.name} onChange={e => setRecipientForm(f => ({ ...f, name: e.target.value }))} />
        <FormControlLabel label={uiText("Mail / approval exemption")} control={<Switch checked={recipientForm.enabled} onChange={(_, v) => setRecipientForm(f => ({ ...f, enabled: v }))} />} />
      </Stack></DialogContent><DialogActions sx={{ p: 2 }}><Button onClick={() => setRecipientDialog(null)}>{uiText("Cancel")}</Button>
        <Button variant="contained" onClick={saveRecipient}>{uiText("Add to list")}</Button></DialogActions>
    </Dialog>

    <Dialog open={testDialog} onClose={() => setTestDialog(false)} fullWidth maxWidth="xs">
      <DialogTitle sx={heading}>{uiText("Send SMTP test email")}</DialogTitle><DialogContent dividers><Stack gap={2} sx={{ pt: .5 }}>
        <TextField select label={uiText("Sender account")} fullWidth value={testSender} onChange={e => setTestSender(e.target.value)}>
          {readySenders.map(s => <MenuItem key={s.id} value={s.id}>{s.email}</MenuItem>)}
        </TextField>
        <TextField label={uiText("Send test to")} placeholder="recipient@company.com" fullWidth type="email" value={testRecipient} onChange={e => setTestRecipient(e.target.value)} />
      </Stack></DialogContent><DialogActions sx={{ p: 2 }}><Button onClick={() => setTestDialog(false)}>{uiText("Cancel")}</Button>
        <Button variant="contained" startIcon={<SendOutlined />} disabled={Boolean(busy) || !emailPattern.test(testRecipient.trim())} onClick={async () => {
          const ok = await execute('test', () => api.post(`${BASE}/test`, { senderId: testSender, recipientEmail: testRecipient.trim() }), 'Test email queued. Check Email History for delivery status.');
          if (ok) setTestDialog(false);
        }}>{uiText("Queue test email")}</Button></DialogActions>
    </Dialog>
    <Snackbar open={Boolean(toast)} autoHideDuration={4500} onClose={() => setToast('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
      <Alert onClose={() => setToast('')} severity="success" sx={{ width: '100%' }}>{uiText(toast)}</Alert>
    </Snackbar>
    <ConfirmDialog
      open={Boolean(deletingSender)}
      title={uiText("Delete sender")}
      message={deletingSender ? `Delete sender ${deletingSender.email}?` : ''}
      confirmText={uiText("Delete")}
      confirmColor="error"
      onClose={() => setDeletingSender(null)}
      onConfirm={async () => {
        const s = deletingSender;
        setDeletingSender(null);
        await execute('delete', () => api.delete(`${BASE}/senders/${s.id}`), 'Sender deleted');
      }}
    />
  </Box>;
}
