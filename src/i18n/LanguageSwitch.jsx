import LanguageOutlined from '@mui/icons-material/LanguageOutlined';
import { useLanguage, setLanguage, t } from './language';
import './language.css';
export default function LanguageSwitch() {
  const language=useLanguage();
  return <div className="cb-language-switch" role="group" aria-label={t('Language')}>
    <LanguageOutlined aria-hidden="true" fontSize="small"/>
    <button type="button" lang="en" title="English" aria-label="English" aria-pressed={language==='en'} onClick={()=>setLanguage('en')}>EN</button>
    <button type="button" lang="vi" title="Tiếng Việt" aria-label="Tiếng Việt" aria-pressed={language==='vi'} onClick={()=>setLanguage('vi')}>VI</button>
  </div>;
}
