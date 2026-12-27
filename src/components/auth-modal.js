import {
  formatAuthError,
  getCurrentSession,
  isSupabaseConfigured,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
  subscribeAuthState,
} from '../utils/auth.js';
import {
  createLocalAccount,
  getLocalSession,
  hasDismissedAuthGate,
  markAuthGateDismissed,
  signInLocalAccount,
  signOutLocalAccount,
} from '../utils/local-auth.js';
import { saveLisaMemory } from '../voice-agent/lisaMemory.js';
import { announceToScreenReader } from '../utils/accessibility.js';
import { t } from '../data/translations.js';

/**
 * Account Sign In / Create Account Modal Controller
 * ---------------------------------------------------------------------------
 * Integrates Supabase email/password authentication into the header without
 * disrupting guest access, localStorage progress, Three.js, or GSAP.
 */
export function initAuthModal({ getLanguage, onAuthStateChanged, onRetrySync } = {}) {
  const triggerBtn = document.getElementById('account-trigger');
  const modal = document.getElementById('account-modal');
  const backdrop = document.getElementById('account-modal-backdrop');
  const closeBtn = document.getElementById('account-modal-close');
  const titleEl = document.getElementById('account-modal-title');
  const subtitleEl = document.getElementById('account-modal-subtitle');
  const bodyEl = document.getElementById('account-modal-body');

  if (!triggerBtn || !modal || !bodyEl) {
    return {
      syncLanguage() {},
      dispose() {},
    };
  }

  let activeTab = 'signin'; // 'signin' | 'signup'
  let currentUser = null;
  let currentSession = null;
  let syncState = { status: 'guest', error: null, lastSyncedAt: null };
  let lastNotifiedUserId = undefined;
  let isBusy = false;
  let showPassword = false;
  let draftName = '';
  let draftEmail = '';
  let feedback = null; // { kind: 'error' | 'success' | 'info', message: string }
  let lastTriggerFocus = null;

  function syncSignedInNameToLisa(user) {
    if (!user) return;
    const rawName =
      user.name ||
      user.user_metadata?.full_name ||
      (user.email && user.email.includes('@') ? user.email.split('@')[0] : user.email) ||
      '';
    if (rawName) {
      saveLisaMemory({ userName: rawName });
      try {
        window.dispatchEvent(new CustomEvent('cs:lisa-memory-updated'));
      } catch {
        // Ignore
      }
    }
  }

  const lang = () => (typeof getLanguage === 'function' ? getLanguage() : 'en');

  function getHandleFromEmail(email) {
    if (!email) return t('auth.account', lang());
    const [name] = String(email).split('@');
    if (!name) return t('auth.account', lang());
    return name.length > 14 ? `${name.slice(0, 12)}…` : name;
  }

  function getSyncBadgeLabel(status, l) {
    if (status === 'syncing') return t('auth.syncSyncing', l);
    if (status === 'synced') return t('auth.syncSynced', l);
    if (status === 'offline') return t('auth.syncOffline', l);
    return t('auth.syncGuest', l);
  }

  function updateHeaderTrigger() {
    const l = lang();
    const labelEl = triggerBtn.querySelector('[data-account-label]');
    const dotEl = triggerBtn.querySelector('[data-account-dot]');
    const syncEl = triggerBtn.querySelector('[data-account-sync]');

    if (currentUser) {
      const st = syncState.status === 'guest' ? 'synced' : syncState.status;
      const syncText = getSyncBadgeLabel(st, l);
      triggerBtn.classList.add('is-signed-in');
      triggerBtn.setAttribute('aria-label', `${t('auth.triggerSignedInAria', l)} (${syncText})`);
      triggerBtn.setAttribute('title', syncState.error ? `${syncText}: ${syncState.error}` : syncText);
      if (dotEl) {
        dotEl.hidden = false;
        dotEl.classList.remove('is-syncing', 'is-synced', 'is-offline');
        dotEl.classList.add(`is-${st}`);
      }
      if (labelEl) {
        labelEl.textContent = currentUser.name
          ? String(currentUser.name).slice(0, 14)
          : getHandleFromEmail(currentUser.email);
      }
      if (syncEl) {
        syncEl.hidden = false;
        syncEl.className = `account-sync-pill is-${st}`;
        syncEl.textContent = syncText;
      }
    } else {
      triggerBtn.classList.remove('is-signed-in');
      triggerBtn.setAttribute('aria-label', t('auth.triggerSignedOutAria', l));
      triggerBtn.removeAttribute('title');
      if (dotEl) {
        dotEl.hidden = true;
        dotEl.classList.remove('is-syncing', 'is-synced', 'is-offline');
      }
      if (labelEl) labelEl.textContent = t('auth.account', l);
      if (syncEl) {
        syncEl.hidden = true;
        syncEl.textContent = '';
      }
    }
  }

  function notifyAuthChange(event, session, user) {
    const nextUserId = user?.id ?? null;
    if (lastNotifiedUserId === nextUserId && event !== 'SIGNED_OUT') {
      return;
    }
    if (lastNotifiedUserId === null && nextUserId === null) {
      return;
    }
    lastNotifiedUserId = nextUserId;
    if (typeof onAuthStateChanged === 'function') {
      onAuthStateChanged({ event, session, user });
    }
  }

  function isOpen() {
    return !modal.hasAttribute('hidden');
  }

  function setModalOpen(open) {
    if (open) {
      lastTriggerFocus = document.activeElement instanceof HTMLElement ? document.activeElement : triggerBtn;
      modal.removeAttribute('hidden');
      triggerBtn.setAttribute('aria-expanded', 'true');
      render();
      window.requestAnimationFrame(() => {
        const firstFocusable = modal.querySelector('input, button:not(#account-modal-close)');
        (firstFocusable || closeBtn)?.focus();
      });
    } else {
      modal.setAttribute('hidden', '');
      triggerBtn.setAttribute('aria-expanded', 'false');
      if (lastTriggerFocus && typeof lastTriggerFocus.focus === 'function') {
        lastTriggerFocus.focus();
      } else {
        triggerBtn.focus();
      }
    }
  }

  function createAlertEl() {
    if (!feedback) return null;
    const box = document.createElement('div');
    box.className = `auth-alert auth-alert--${feedback.kind}`;
    box.setAttribute('role', feedback.kind === 'error' ? 'alert' : 'status');
    box.setAttribute('aria-live', 'polite');
    box.textContent = feedback.message;
    return box;
  }

  function renderSignedInView(l) {
    if (titleEl) titleEl.textContent = t('auth.profileTitle', l);
    if (subtitleEl) {
      subtitleEl.textContent = currentUser.isLocal
        ? 'Signed in locally (saved securely in your browser).'
        : t('auth.profileSubtitle', l);
    }

    const card = document.createElement('div');
    card.className = 'auth-profile-card';

    if (currentUser.name) {
      const nameRow = document.createElement('div');
      nameRow.className = 'auth-profile-row';
      const nLbl = document.createElement('span');
      nLbl.className = 'auth-profile-label';
      nLbl.textContent = 'Name';
      const nVal = document.createElement('strong');
      nVal.className = 'auth-profile-value';
      nVal.textContent = currentUser.name;
      nameRow.append(nLbl, nVal);
      card.append(nameRow);
    }

    const emailRow = document.createElement('div');
    emailRow.className = 'auth-profile-row';
    const emailLabel = document.createElement('span');
    emailLabel.className = 'auth-profile-label';
    emailLabel.textContent = currentUser.isLocal ? 'Email / Username' : t('auth.emailLabel', l);
    const emailVal = document.createElement('strong');
    emailVal.className = 'auth-profile-value';
    emailVal.textContent = currentUser.email || '';
    emailRow.append(emailLabel, emailVal);

    const statusRow = document.createElement('div');
    statusRow.className = 'auth-profile-row';
    const statusLabel = document.createElement('span');
    statusLabel.className = 'auth-profile-label';
    statusLabel.textContent = t('auth.statusLabel', l);
    const statusBadge = document.createElement('span');
    const verified = Boolean(currentUser.isLocal || currentUser.email_confirmed_at);
    statusBadge.className = `auth-status-badge ${verified ? 'is-verified' : 'is-pending'}`;
    statusBadge.textContent = currentUser.isLocal
      ? 'Local Active'
      : verified
        ? t('auth.verifiedBadge', l)
        : t('auth.pendingBadge', l);
    statusRow.append(statusLabel, statusBadge);

    card.append(emailRow, statusRow);

    const effectiveSyncStatus = syncState.status === 'guest' ? 'synced' : syncState.status;

    if (!currentUser.isLocal) {
      const syncRow = document.createElement('div');
      syncRow.className = 'auth-profile-row';
      const syncLabel = document.createElement('span');
      syncLabel.className = 'auth-profile-label';
      syncLabel.textContent = t('auth.syncLabel', l);
      const syncBadge = document.createElement('span');
      syncBadge.id = 'auth-sync-status-badge';
      syncBadge.className = `auth-sync-badge is-${effectiveSyncStatus}`;
      syncBadge.setAttribute('aria-live', 'polite');
      syncBadge.textContent = getSyncBadgeLabel(effectiveSyncStatus, l);
      syncRow.append(syncLabel, syncBadge);
      card.append(syncRow);
    }

    if (!currentUser.isLocal && effectiveSyncStatus === 'offline') {
      const offlineMsg = document.createElement('p');
      offlineMsg.className = 'auth-sync-offline-msg';
      offlineMsg.textContent = t('auth.syncOfflineHint', l);
      card.append(offlineMsg);
    }

    const note = document.createElement('p');
    note.className = 'auth-guest-note';
    note.textContent = t('auth.localSyncNote', l);

    const actions = document.createElement('div');
    actions.className = 'auth-actions-stack';

    if (effectiveSyncStatus === 'offline' && typeof onRetrySync === 'function') {
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.id = 'auth-retry-sync-btn';
      retryBtn.className = 'auth-secondary-btn';
      retryBtn.textContent = t('auth.retrySync', l);
      retryBtn.addEventListener('click', () => onRetrySync());
      actions.append(retryBtn);
    }

    const signOutBtn = document.createElement('button');
    signOutBtn.type = 'button';
    signOutBtn.id = 'auth-signout-btn';
    signOutBtn.className = 'btn btn--primary auth-submit-btn';
    signOutBtn.disabled = isBusy;
    signOutBtn.textContent = isBusy ? t('auth.signingOut', l) : t('auth.signOutBtn', l);
    signOutBtn.addEventListener('click', handleSignOut);

    const continueBtn = document.createElement('button');
    continueBtn.type = 'button';
    continueBtn.className = 'auth-secondary-btn';
    continueBtn.textContent = t('auth.closeModal', l);
    continueBtn.addEventListener('click', () => setModalOpen(false));

    actions.append(signOutBtn, continueBtn);

    bodyEl.replaceChildren();
    const alertEl = createAlertEl();
    if (alertEl) bodyEl.append(alertEl);
    bodyEl.append(card, note, actions);
  }

  function renderAuthFormView(l) {
    if (titleEl) {
      titleEl.textContent = activeTab === 'signin' ? t('auth.signInTitle', l) : t('auth.signUpTitle', l);
    }
    if (subtitleEl) {
      subtitleEl.textContent =
        'Sign in or create a free local account so Lisa greets you by name, or continue straight as Guest.';
    }

    const tabs = document.createElement('div');
    tabs.className = 'auth-tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', t('auth.tabsLabel', l));

    const signInTab = document.createElement('button');
    signInTab.type = 'button';
    signInTab.role = 'tab';
    signInTab.className = 'auth-tab';
    signInTab.setAttribute('aria-selected', activeTab === 'signin' ? 'true' : 'false');
    signInTab.textContent = t('auth.signInTab', l);
    signInTab.addEventListener('click', () => {
      activeTab = 'signin';
      feedback = null;
      render();
    });

    const signUpTab = document.createElement('button');
    signUpTab.type = 'button';
    signUpTab.role = 'tab';
    signUpTab.className = 'auth-tab';
    signUpTab.setAttribute('aria-selected', activeTab === 'signup' ? 'true' : 'false');
    signUpTab.textContent = t('auth.signUpTab', l);
    signUpTab.addEventListener('click', () => {
      activeTab = 'signup';
      feedback = null;
      render();
    });

    tabs.append(signInTab, signUpTab);

    const form = document.createElement('form');
    form.className = 'auth-form';
    form.noValidate = true;

    let nameInput = null;
    if (activeTab === 'signup') {
      const nameGroup = document.createElement('div');
      nameGroup.className = 'auth-field';
      const nameLabel = document.createElement('label');
      nameLabel.htmlFor = 'auth-name-input';
      nameLabel.textContent = 'Full Name';
      nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.id = 'auth-name-input';
      nameInput.className = 'auth-input';
      nameInput.autocomplete = 'name';
      nameInput.required = true;
      nameInput.placeholder = 'e.g. Ramesh';
      nameInput.value = draftName;
      nameInput.addEventListener('input', () => {
        draftName = nameInput.value;
      });
      nameGroup.append(nameLabel, nameInput);
      form.append(nameGroup);
    }

    const emailGroup = document.createElement('div');
    emailGroup.className = 'auth-field';
    const emailLabel = document.createElement('label');
    emailLabel.htmlFor = 'auth-email-input';
    emailLabel.textContent = 'Email or Username';
    const emailInput = document.createElement('input');
    emailInput.type = 'text';
    emailInput.id = 'auth-email-input';
    emailInput.className = 'auth-input';
    emailInput.autocomplete = 'username';
    emailInput.required = true;
    emailInput.placeholder = 'ramesh or you@example.com';
    emailInput.value = draftEmail;
    emailInput.addEventListener('input', () => {
      draftEmail = emailInput.value;
    });
    emailGroup.append(emailLabel, emailInput);

    const passGroup = document.createElement('div');
    passGroup.className = 'auth-field';
    const passLabel = document.createElement('label');
    passLabel.htmlFor = 'auth-password-input';
    passLabel.textContent = t('auth.passwordLabel', l);

    const passWrap = document.createElement('div');
    passWrap.className = 'auth-password-wrap';
    const passInput = document.createElement('input');
    passInput.type = showPassword ? 'text' : 'password';
    passInput.id = 'auth-password-input';
    passInput.className = 'auth-input';
    passInput.autocomplete = activeTab === 'signin' ? 'current-password' : 'new-password';
    passInput.required = true;
    passInput.minLength = 6;
    passInput.placeholder = t('auth.passwordPlaceholder', l);

    const togglePassBtn = document.createElement('button');
    togglePassBtn.type = 'button';
    togglePassBtn.className = 'auth-toggle-vis';
    togglePassBtn.setAttribute('aria-pressed', showPassword ? 'true' : 'false');
    togglePassBtn.textContent = showPassword ? t('auth.hidePassword', l) : t('auth.showPassword', l);
    togglePassBtn.addEventListener('click', () => {
      showPassword = !showPassword;
      passInput.type = showPassword ? 'text' : 'password';
      togglePassBtn.setAttribute('aria-pressed', showPassword ? 'true' : 'false');
      togglePassBtn.textContent = showPassword ? t('auth.hidePassword', l) : t('auth.showPassword', l);
    });

    passWrap.append(passInput, togglePassBtn);
    passGroup.append(passLabel, passWrap);

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.id = 'auth-submit-btn';
    submitBtn.className = 'btn btn--primary auth-submit-btn';
    submitBtn.disabled = isBusy;
    submitBtn.textContent = isBusy
      ? t('auth.processing', l)
      : activeTab === 'signin'
      ? t('auth.signInBtn', l)
      : t('auth.signUpBtn', l);

    form.append(emailGroup, passGroup, submitBtn);

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (isBusy) return;

      const fullName = nameInput ? nameInput.value.trim() : '';
      if (nameInput) draftName = fullName;
      const email = emailInput.value.trim();
      draftEmail = email;
      const password = passInput.value;
      const currentLang = lang();

      if (true) {
        isBusy = true;
        feedback = null;
        render();
        const res =
          activeTab === 'signup'
            ? await createLocalAccount({ name: fullName, identifier: email, password })
            : await signInLocalAccount({ identifier: email, password });
        isBusy = false;
        if (res.error) {
          feedback = { kind: 'error', message: res.error.message };
          render();
          return;
        }
        currentUser = res.user;
        currentSession = { user: res.user, isLocal: true };
        syncSignedInNameToLisa(res.user);
        feedback = {
          kind: 'success',
          message:
            activeTab === 'signup'
              ? `Welcome, ${res.user.name}! Your local account is ready.`
              : `Welcome back, ${res.user.name}!`,
        };
        updateHeaderTrigger();
        announceToScreenReader(feedback.message);
        render();
        window.setTimeout(() => setModalOpen(false), 450);
        return;
      }

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        feedback = { kind: 'error', message: t('auth.invalidEmail', currentLang) };
        render();
        return;
      }
      if (!password || password.length < 6) {
        feedback = { kind: 'error', message: t('auth.shortPassword', currentLang) };
        render();
        return;
      }

      isBusy = true;
      feedback = null;
      render();

      if (activeTab === 'signup') {
        const res = await signUpWithEmail({ email, password });
        isBusy = false;

        if (res.error) {
          feedback = { kind: 'error', message: formatAuthError(res.error, currentLang) };
          render();
          return;
        }

        if (res.needsEmailConfirmation) {
          activeTab = 'signin';
          feedback = {
            kind: 'success',
            message: t('auth.confirmEmailSent', currentLang),
          };
          announceToScreenReader(t('auth.confirmEmailSent', currentLang));
          render();
          return;
        }

        currentUser = res.user;
        currentSession = res.session;
        syncSignedInNameToLisa({ email: res.user?.email, name: fullName || undefined });
        markAuthGateDismissed();
        feedback = { kind: 'success', message: t('auth.accountCreatedSignedIn', currentLang) };
        updateHeaderTrigger();
        announceToScreenReader(t('auth.accountCreatedSignedIn', currentLang));
        notifyAuthChange('SIGNED_IN', res.session, res.user);
        render();
      } else {
        const res = await signInWithEmail({ email, password });
        isBusy = false;

        if (res.error) {
          feedback = { kind: 'error', message: formatAuthError(res.error, currentLang) };
          render();
          return;
        }

        currentUser = res.user;
        currentSession = res.session;
        syncSignedInNameToLisa(res.user);
        markAuthGateDismissed();
        feedback = { kind: 'success', message: t('auth.signedInSuccess', currentLang) };
        updateHeaderTrigger();
        announceToScreenReader(t('auth.signedInSuccess', currentLang));
        notifyAuthChange('SIGNED_IN', res.session, res.user);
        render();
      }
    });

    const guestNote = document.createElement('p');
    guestNote.className = 'auth-guest-note';
    guestNote.textContent =
      'Your credentials stay 100% private in your browser (salted SHA-256 hash). No external server or database required.';

    const guestBtn = document.createElement('button');
    guestBtn.type = 'button';
    guestBtn.id = 'auth-continue-guest';
    guestBtn.className = 'auth-secondary-btn';
    guestBtn.textContent = t('auth.continueGuest', l);
    guestBtn.addEventListener('click', () => {
      markAuthGateDismissed();
      setModalOpen(false);
    });

    bodyEl.replaceChildren();
    bodyEl.append(tabs);
    const alertEl = createAlertEl();
    if (alertEl) bodyEl.append(alertEl);
    bodyEl.append(form, guestNote, guestBtn);
  }

  async function handleSignOut() {
    if (isBusy) return;
    const currentLang = lang();
    if (currentUser?.isLocal) {
      signOutLocalAccount();
      currentUser = null;
      currentSession = null;
      activeTab = 'signin';
      draftName = '';
      draftEmail = '';
      feedback = { kind: 'info', message: t('auth.signedOutSuccess', currentLang) };
      updateHeaderTrigger();
      announceToScreenReader(t('auth.signedOutSuccess', currentLang));
      render();
      return;
    }

    isBusy = true;
    feedback = null;
    render();

    const { error } = await signOutUser();
    isBusy = false;

    if (error) {
      feedback = { kind: 'error', message: formatAuthError(error, currentLang) };
      render();
      return;
    }

    currentUser = null;
    currentSession = null;
    activeTab = 'signin';
    draftEmail = '';
    feedback = { kind: 'info', message: t('auth.signedOutSuccess', currentLang) };
    updateHeaderTrigger();
    announceToScreenReader(t('auth.signedOutSuccess', currentLang));
    notifyAuthChange('SIGNED_OUT', null, null);
    render();
  }

  function render() {
    const l = lang();
    if (closeBtn) {
      closeBtn.setAttribute('aria-label', t('auth.closeModal', l));
    }
    if (currentUser && currentSession) {
      renderSignedInView(l);
    } else {
      renderAuthFormView(l);
    }
  }

  triggerBtn.addEventListener('click', () => {
    feedback = null;
    setModalOpen(!isOpen());
  });
  closeBtn?.addEventListener('click', () => {
    markAuthGateDismissed();
    setModalOpen(false);
  });
  backdrop?.addEventListener('click', () => {
    markAuthGateDismissed();
    setModalOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) {
      markAuthGateDismissed();
      setModalOpen(false);
    }
  });

  const useLocalAuthFirst = true;

  if (useLocalAuthFirst) {
    const localUser = getLocalSession();
    if (localUser) {
      currentUser = localUser;
      currentSession = { user: localUser, isLocal: true };
      syncSignedInNameToLisa(localUser);
    } else if (!hasDismissedAuthGate()) {
      setModalOpen(true);
    }
  } else if (isSupabaseConfigured) {
    getCurrentSession().then(({ session, user }) => {
      currentSession = session;
      currentUser = user;
      if (user) syncSignedInNameToLisa(user);
      updateHeaderTrigger();
      notifyAuthChange('INITIAL_SESSION', session, user);
      if (!user && !hasDismissedAuthGate()) {
        setModalOpen(true);
      } else if (isOpen()) {
        render();
      }
    });
  }

  const unsubscribe =
    !useLocalAuthFirst && isSupabaseConfigured
      ? subscribeAuthState(({ event, session, user }) => {
          currentSession = session;
          currentUser = user;
          updateHeaderTrigger();
          notifyAuthChange(event, session, user);

          if (event === 'SIGNED_IN' && isOpen()) {
            feedback = { kind: 'success', message: t('auth.signedInSuccess', lang()) };
          } else if (event === 'SIGNED_OUT' && isOpen()) {
            feedback = { kind: 'info', message: t('auth.signedOutSuccess', lang()) };
          }

          if (isOpen()) render();
        })
      : () => {};

  updateHeaderTrigger();

  return {
    syncLanguage() {
      updateHeaderTrigger();
      if (isOpen()) render();
    },
    setSyncState(nextSyncState) {
      syncState = {
        status: nextSyncState?.status || 'guest',
        error: nextSyncState?.error || null,
        lastSyncedAt: nextSyncState?.lastSyncedAt || null,
      };
      updateHeaderTrigger();
      if (isOpen() && currentUser) {
        render();
      }
    },
    dispose() {
      unsubscribe();
    },
  };
}
