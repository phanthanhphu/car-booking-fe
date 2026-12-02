import { t as uiText, useLanguage } from '../i18n/language';
import React, { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import BusinessOutlined from '@mui/icons-material/BusinessOutlined';
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined';
import DirectionsCarFilledOutlined from '@mui/icons-material/DirectionsCarFilledOutlined';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import EventAvailableOutlined from '@mui/icons-material/EventAvailableOutlined';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import LoginRounded from '@mui/icons-material/LoginRounded';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import backgroundLogin from '../assets/images/background/car_booking_login.jpg';
import youngoneLogo from '../assets/svg/logos/logo-youngone.png';
import { useAuth } from '../context/AuthContext';
import './LoginPage.css';
import LanguageSwitch from '../i18n/LanguageSwitch';

export default function LoginPage() {
  useLanguage();

  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [loginType, setLoginType] = useState('DOMAIN');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const pending = useRef(false);
  const isDomain = loginType === 'DOMAIN';

  const submit = async (event) => {
    event.preventDefault();
    if (pending.current) return;
    if (!identifier.trim() || !password) {
      setError(isDomain ? 'Enter your Domain account and Windows password.' : 'Enter your system username/email and password.');
      return;
    }
    pending.current = true;
    setSubmitting(true);
    setError('');
    try {
      const result = await login(identifier.trim(), password, loginType);
      if (!result?.ok) {
        setError(result?.message || 'Unable to sign in. Please check your credentials.');
        return;
      }
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch {
      setError('Unable to sign in. Please try again.');
    } finally {
      pending.current = false;
      setSubmitting(false);
    }
  };

  const selectType = (type) => {
    if (pending.current || type === loginType) return;
    setLoginType(type);
    setPassword('');
    setShowPw(false);
    setError('');
  };

  return (
    <main className="cb-login">
      <section className="cb-login-hero" aria-label={uiText("Car Booking System")} style={{ backgroundImage: `linear-gradient(180deg, rgba(18,40,56,.82) 0%, rgba(30,58,82,.10) 29%, rgba(30,58,82,.06) 48%, rgba(18,40,56,.76) 76%, rgba(18,40,56,.96) 100%), url(${backgroundLogin})` }}>
        <div className="cb-login-hero-top">
          <span className="cb-login-brand-icon"><DirectionsCarFilledOutlined aria-hidden="true" /></span>
          <span>{"" + uiText("Car Booking") + " "}<small>{uiText("Management System")}</small></span>
        </div>
        <div className="cb-login-hero-content">
          <div className="cb-login-accent" />
          <h1>{uiText("Company travel,")}<br />{uiText("made simple.")}</h1>
          <p>{uiText("Request a vehicle, get approval and track your trip.")}</p>
          <div className="cb-login-workflow" aria-label={uiText("Booking workflow")}>
            <span><DirectionsCarFilledOutlined aria-hidden="true" />{" " + uiText("Request")}</span>
            <i aria-hidden="true" />
            <span><FactCheckOutlined aria-hidden="true" />{" " + uiText("Approval")}</span>
            <i aria-hidden="true" />
            <span><EventAvailableOutlined aria-hidden="true" />{" " + uiText("Assignment")}</span>
          </div>
        </div>
      </section>
      <section className="cb-login-panel" aria-labelledby="cb-login-title">
        <div className="cb-login-language"><LanguageSwitch/></div>
        <div className="cb-login-brand"><img src={youngoneLogo} alt="Youngone" /></div>
        <div className="cb-login-content">
          <header className="cb-login-heading">
            <h2 id="cb-login-title">{uiText("Sign in")}</h2>
            <p>{uiText("Access your Car Booking workspace.")}</p>
          </header>
          <form className="cb-login-form" onSubmit={submit} noValidate aria-busy={submitting}>
            <div className="cb-login-modes" role="group" aria-label={uiText("Account type")}>
              <button type="button" className={isDomain ? 'is-active' : ''} aria-pressed={isDomain} disabled={submitting} onClick={() => selectType('DOMAIN')}><BusinessOutlined aria-hidden="true" />{" " + uiText("Domain Account")}</button>
              <button type="button" className={!isDomain ? 'is-active' : ''} aria-pressed={!isDomain} disabled={submitting} onClick={() => selectType('SYSTEM')}><AdminPanelSettingsOutlined aria-hidden="true" />{" " + uiText("System Account")}</button>
            </div>
            <div className="cb-login-mode-help" id="cb-login-mode-help">{isDomain ? uiText("Use your Windows / company domain credentials.") : uiText("Use your administrator-created system account.")}</div>
            <div className="cb-login-field">
              <label htmlFor="cb-login-identifier">{isDomain ? uiText("Domain email / account") : uiText("System username or email")}</label>
              <div className="cb-login-input">
                <EmailOutlined aria-hidden="true" />
                <input id="cb-login-identifier" name="username" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} required disabled={submitting} aria-describedby="cb-login-mode-help" value={identifier} onChange={e => { setIdentifier(e.target.value); setError(''); }} placeholder={isDomain ? 'e.g. nguyenvana.st' : uiText("Enter username or email")} />
              </div>
            </div>
            <div className="cb-login-field">
              <label htmlFor="cb-login-password">{isDomain ? uiText("Windows / Domain password") : uiText("System password")}</label>
              <div className="cb-login-input">
                <LockOutlined aria-hidden="true" />
                <input id="cb-login-password" name="password" type={showPw ? 'text' : 'password'} autoComplete="current-password" required disabled={submitting} value={password} onChange={e => { setPassword(e.target.value); setError(''); }} placeholder={uiText("Enter your password")} />
                <button className="cb-login-reveal" type="button" aria-label={showPw ? uiText("Hide password") : uiText("Show password")} aria-pressed={showPw} disabled={submitting} onClick={() => setShowPw(v => !v)}>{showPw ? <VisibilityOff aria-hidden="true" /> : <Visibility aria-hidden="true" />}</button>
              </div>
            </div>
            {error && <div className="cb-login-error" role="alert"><ErrorOutline aria-hidden="true" /><span>{uiText(error)}</span></div>}
            <button className="cb-login-submit" type="submit" disabled={submitting}>{submitting ? <span className="cb-login-spinner" aria-hidden="true" /> : <LoginRounded aria-hidden="true" />}{submitting ? uiText("Signing in…") : uiText("Sign in")}</button>
          </form>
          <div className="cb-login-access"><LockOutlined aria-hidden="true" />{" " + uiText("For authorized Youngone users only")}</div>
        </div>
        <footer className="cb-login-footer"><span>{uiText("Car Booking System")}</span><span>{uiText("Developed by BSL IT")}</span></footer>
      </section>
    </main>
  );
}
