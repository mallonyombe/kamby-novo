import {signInIdentity} from './merchant-domain.js';
import {bindPasswordVisibility} from './password-visibility.js';
import {setButtonBusy} from './loading.js';

// One controller for the approved account form; no dependency on editor capabilities.
export function bindAccountAuth({platform,catalogueConfig,loadAccount,waitForAccount,message}) {
  const byId = id => document.getElementById(id);
  const passwordButton = byId('btnAccountSignIn');
  const googleButton = byId('btnGoogleSignIn');
  let activeAttempt = false;
  function beginAttempt(button, alternative) {
    activeAttempt = true;
    const alternativeWasDisabled = alternative.disabled;
    button.disabled = true;
    alternative.disabled = true;
    setButtonBusy(button, true);
    return () => {
      setButtonBusy(button, false);
      button.disabled = false;
      alternative.disabled = alternativeWasDisabled;
      activeAttempt = false;
    };
  }
  byId('profileLoginForm').addEventListener('submit',async event=>{
    event.preventDefault();
    const button=passwordButton;
    if(activeAttempt || button.disabled)return;
    if(!navigator.onLine){
      message('accountLoginError','Sem ligação à internet. Liga-te e tenta novamente.');
      return;
    }
    const finish = beginAttempt(button, googleButton);
    message('accountLoginError','');
    try {
      const identity=signInIdentity(byId('accountIdentity').value);
      const {error}=await platform.auth.signInWithPassword({...identity,password:byId('accountPassword').value});
      if(error) throw error;
      byId('accountPassword').value='';
      // Session creation and profile hydration have different outcomes.
      try {
        await waitForAccount();
        await loadAccount();
      } catch {
        message('accountLoginError','Sessão iniciada. Não foi possível carregar a conta. Tenta novamente no Perfil.');
      }
    } catch(error) {
      const value=error.code==='invalid_credentials' ? 'Telefone, email ou palavra-passe incorretos.' : error.code==='email_not_confirmed' ? 'Abre o e-mail de confirmação e toca no link antes de entrar.' : error.message?.startsWith('Indica') ? error.message : 'Não foi possível entrar. Verifica os dados e a ligação.';
      message('accountLoginError',value);
    } finally { finish(); }
  });
  bindPasswordVisibility(byId('accountPassword'), byId('btnShowAccountPassword'));
  const loginPanel = byId('settingsLoginPanel');
  let googleSettingsRequest;
  let googleEnabled = false;
  function refreshGoogle() {
    if (byId('accountSocial').hidden || googleSettingsRequest || googleEnabled) return;
    googleSettingsRequest = fetch(new URL('/auth/v1/settings', catalogueConfig.supabaseUrl), {
      headers: { apikey: catalogueConfig.publishableKey },
      cache: 'no-store'
    }).then(async response => {
      if (!response.ok) throw new Error('Auth settings unavailable');
      const settings = await response.json();
      googleEnabled = settings.external?.google === true;
      googleButton.hidden = !googleEnabled;
    }).catch(() => {}).finally(() => { googleSettingsRequest = null; });
  }
  new MutationObserver(refreshGoogle).observe(byId('accountSocial'), { attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('online', refreshGoogle);
  refreshGoogle();
  googleButton.addEventListener('click', async () => {
    if (activeAttempt || googleButton.disabled) return;
    if (!navigator.onLine) { message(loginPanel.hidden ? 'settingsScreenNotice' : 'accountLoginError', 'Sem ligação à internet. Liga-te e tenta novamente.'); return; }
    const finish = beginAttempt(googleButton, passwordButton);
    const feedback = loginPanel.hidden ? 'settingsScreenNotice' : 'accountLoginError';
    message(feedback, '');
    try {
      const { error } = await platform.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: new URL('/', window.location.origin).href }
      });
      if (error) throw error;
    } catch {
      message(feedback, loginPanel.hidden ? 'Para criar uma conta Kamby, continua com e-mail. Se já tens conta Google, tenta entrar novamente.' : 'Não foi possível continuar com Google. Tenta novamente.');
    } finally {
      finish();
    }
  });
}
