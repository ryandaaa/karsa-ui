import { getState, updateSettings } from './store';
import { initStandaloneUI, showToast } from './ui';

function deriveAccountName(email: string): string {
  const local = email.split('@')[0]?.trim() || 'Ryanda';
  const cleaned = local.replace(/[._-]+/g, ' ').trim();
  if (!cleaned) return 'Ryanda';
  return cleaned
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function initLoginPage() {
  initStandaloneUI();

  const st = getState();
  const activeEmailEl = document.getElementById('login-active-email');
  if (activeEmailEl) {
    activeEmailEl.textContent = `Design System · ${st.accountEmail}`;
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-account-name]')) {
    el.textContent = st.accountName;
  }

  const form = document.getElementById('login-form') as HTMLFormElement | null;
  const emailInput = document.getElementById('login-email') as HTMLInputElement | null;
  const emailErr = document.getElementById('login-email-error');
  const pwInput = document.getElementById('login-password') as HTMLInputElement | null;
  const pwGroup = document.getElementById('login-pw-group');
  const pwErr = document.getElementById('login-password-error');
  const togglePwBtn = document.getElementById('login-toggle-pw') as HTMLButtonElement | null;
  const eyeOpen = document.getElementById('login-pw-eye-open');
  const eyeClosed = document.getElementById('login-pw-eye-closed');
  const banner = document.getElementById('login-status-banner');
  const fillDemoBtn = document.getElementById('login-fill-demo-btn');
  const passkeyBtn = document.getElementById('login-passkey-btn') as HTMLButtonElement | null;

  const setStatus = (msg: string | null, tone: 'neutral' | 'error' = 'neutral') => {
    if (!banner) return;
    if (!msg) {
      banner.hidden = true;
      banner.textContent = '';
      delete banner.dataset.tone;
      return;
    }
    banner.textContent = msg;
    banner.dataset.tone = tone;
    banner.hidden = false;
  };

  const validateEmail = (): boolean => {
    if (!emailInput || !emailErr) return true;
    const val = emailInput.value.trim();
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
    if (!ok) {
      emailInput.setAttribute('aria-invalid', 'true');
      emailErr.textContent = val ? 'Enter a valid work email address.' : 'Work email is required.';
      emailErr.hidden = false;
    } else {
      emailInput.removeAttribute('aria-invalid');
      emailErr.hidden = true;
    }
    return ok;
  };

  const validatePassword = (): boolean => {
    if (!pwInput || !pwGroup || !pwErr) return true;
    const val = pwInput.value;
    const ok = val.length >= 8;
    if (!ok) {
      pwInput.setAttribute('aria-invalid', 'true');
      pwGroup.setAttribute('data-invalid', 'true');
      pwErr.textContent = val.length === 0 ? 'Password is required.' : 'Password must be at least 8 characters.';
      pwErr.hidden = false;
    } else {
      pwInput.removeAttribute('aria-invalid');
      pwGroup.removeAttribute('data-invalid');
      pwErr.hidden = true;
    }
    return ok;
  };

  emailInput?.addEventListener('input', () => {
    if (emailInput.getAttribute('aria-invalid') === 'true') validateEmail();
    setStatus(null);
  });

  pwInput?.addEventListener('input', () => {
    if (pwInput.getAttribute('aria-invalid') === 'true') validatePassword();
    setStatus(null);
  });

  togglePwBtn?.addEventListener('click', () => {
    if (!pwInput || !togglePwBtn) return;
    const nextShow = pwInput.type === 'password';
    pwInput.type = nextShow ? 'text' : 'password';
    togglePwBtn.setAttribute('aria-pressed', nextShow ? 'true' : 'false');
    togglePwBtn.setAttribute('aria-label', nextShow ? 'Hide password' : 'Show password');
    togglePwBtn.title = nextShow ? 'Hide password' : 'Show password';
    if (eyeOpen && eyeClosed) {
      eyeOpen.toggleAttribute('hidden', nextShow);
      eyeClosed.toggleAttribute('hidden', !nextShow);
    }
  });

  fillDemoBtn?.addEventListener('click', () => {
    if (emailInput) emailInput.value = 'ryanda@karsa.dev';
    if (pwInput) pwInput.value = 'karsa-webhook-demo';
    validateEmail();
    validatePassword();
    setStatus('Demo workspace credentials loaded. Select Sign in to open the console.');
    document.getElementById('login-submit-btn')?.focus();
  });

  const completeSignIn = (email: string, methodLabel: string) => {
    const accountName = deriveAccountName(email);
    updateSettings({ accountEmail: email, accountName });
    showToast(`Signed in via ${methodLabel}`, `${accountName} · ${email}`);
    window.setTimeout(() => {
      window.location.href = '/';
    }, 320);
  };

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const okEmail = validateEmail();
    const okPw = validatePassword();
    if (!okEmail) {
      emailInput?.focus();
      return;
    }
    if (!okPw) {
      pwInput?.focus();
      return;
    }
    completeSignIn(emailInput!.value.trim(), 'password');
  });

  // Explicit passkey sign-in flow with capability guard & static demo fallback
  passkeyBtn?.addEventListener('click', async () => {
    const emailVal = emailInput?.value.trim() || st.accountEmail;
    try {
      if (
        typeof window.PublicKeyCredential !== 'undefined' &&
        typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
      ) {
        const available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
        if (!available) {
          setStatus('No platform passkey authenticator found on this device. Loaded demo verification instead.');
        }
      }
      completeSignIn(emailVal, 'passkey');
    } catch {
      completeSignIn(emailVal, 'passkey');
    }
  });

  // Reset password modal dialog
  const resetDlg = document.getElementById('login-reset-dialog') as HTMLDialogElement | null;
  const resetForm = document.getElementById('login-reset-form') as HTMLFormElement | null;
  const resetEmailInput = document.getElementById('login-reset-email') as HTMLInputElement | null;
  const resetEmailErr = document.getElementById('login-reset-error');

  document.getElementById('login-forgot-btn')?.addEventListener('click', () => {
    if (!resetDlg) return;
    if (resetEmailInput) {
      resetEmailInput.value = emailInput?.value.trim() || '';
      resetEmailInput.removeAttribute('aria-invalid');
    }
    if (resetEmailErr) {
      resetEmailErr.hidden = true;
      resetEmailErr.textContent = '';
    }
    resetDlg.showModal();
  });

  resetForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!resetEmailInput || !resetEmailErr) return;
    const val = resetEmailInput.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
      resetEmailInput.setAttribute('aria-invalid', 'true');
      resetEmailErr.textContent = 'Enter a valid account email address.';
      resetEmailErr.hidden = false;
      resetEmailInput.focus();
      return;
    }
    resetDlg?.close();
    showToast('Reset instructions queued', `Preview notice sent for ${val}.`);
  });
}
