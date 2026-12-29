/* ==========================================================================
   WAYLO — Supabase Authentication & Session Protection (auth.js)
   Vanilla JavaScript controller using window.WayloSupabase (Supabase JS v2)
   and window.WayloAppSession (script.js).
   ========================================================================== */

(function initWayloAuthModule() {
  'use strict';

  const RESEND_COOLDOWN_SECONDS = 60;
  const MIN_PASSWORD_LENGTH = 8;

  let authClient = null;
  let authSubscription = null;
  let currentView = 'login';
  let activeSessionUserId = null;
  let pendingActivationUserId = null;
  let pendingActivationPromise = null;
  let pendingRefreshPromise = null;
  let pendingRefreshUserId = null;
  let activationNonce = 0;
  let isRecoveryMode = false;
  let preserveNextSignOutAlert = false;
  let isBusy = false;
  let pendingVerificationEmail = '';
  let resendCooldownRemaining = 0;
  let resendTimerId = null;
  let pendingLogoutUserId = null;
  let isPendingLogoutRetrying = false;
  let pendingClientInitPromise = null;
  let initialUrlSignals = null;
  let authEventsBound = false;

  const WAKING_REVEAL_DELAY_MS = 220;

  const els = {};

  function cacheElements() {
    els.authScreen = document.getElementById('authScreen');
    els.authCard = document.getElementById('authCard');
    els.authAlert = document.getElementById('authAlert');

    els.views = {
      login: document.getElementById('authViewLogin'),
      signup: document.getElementById('authViewSignup'),
      forgot: document.getElementById('authViewForgot'),
      'update-password': document.getElementById('authViewUpdatePassword'),
      verify: document.getElementById('authViewVerify'),
      waking: document.getElementById('authViewWaking')
    };

    els.wakingView = els.views.waking;
    els.wakingTitle = document.getElementById('authWakingTitle');
    els.wakingDesc = document.getElementById('authWakingDesc');
    els.wakingHint = document.getElementById('authWakingHint');
    els.retryConnectBtn = document.getElementById('authRetryConnectBtn');

    els.loginEmail = document.getElementById('authLoginEmail');
    els.loginPassword = document.getElementById('authLoginPassword');
    els.loginSubmitBtn = document.getElementById('authLoginSubmitBtn');
    els.goForgotBtn = document.getElementById('authGoForgotBtn');
    els.goSignupBtn = document.getElementById('authGoSignupBtn');

    els.signupName = document.getElementById('authSignupName');
    els.signupEmail = document.getElementById('authSignupEmail');
    els.signupPassword = document.getElementById('authSignupPassword');
    els.signupConfirmPassword = document.getElementById('authSignupConfirmPassword');
    els.signupSubmitBtn = document.getElementById('authSignupSubmitBtn');
    els.goLoginFromSignupBtn = document.getElementById('authGoLoginFromSignupBtn');

    els.forgotEmail = document.getElementById('authForgotEmail');
    els.forgotSubmitBtn = document.getElementById('authForgotSubmitBtn');
    els.goLoginFromForgotBtn = document.getElementById('authGoLoginFromForgotBtn');

    els.newPassword = document.getElementById('authNewPassword');
    els.confirmNewPassword = document.getElementById('authConfirmNewPassword');
    els.updatePwSubmitBtn = document.getElementById('authUpdatePwSubmitBtn');
    els.cancelRecoveryBtn = document.getElementById('authCancelRecoveryBtn');

    els.verifyDesc = document.getElementById('authVerifyDesc');
    els.resendVerifyBtn = document.getElementById('authResendVerifyBtn');
    els.goLoginFromVerifyBtn = document.getElementById('authGoLoginFromVerifyBtn');

    els.menuLogoutBtn = document.getElementById('menuLogoutBtn');
    els.profileDropdown = document.getElementById('profileDropdown');
    els.profileTriggerBtn = document.getElementById('userProfileBtn');

    els.pendingLogoutModal = document.getElementById('pendingLogoutModal');
    els.closePendingLogoutModalBtn = document.getElementById('closePendingLogoutModalBtn');
    els.pendingLogoutSummaryChip = document.getElementById('pendingLogoutSummaryChip');
    els.pendingLogoutStatusMsg = document.getElementById('pendingLogoutStatusMsg');
    els.pendingLogoutRetryBtn = document.getElementById('pendingLogoutRetryBtn');
    els.pendingLogoutCancelBtn = document.getElementById('pendingLogoutCancelBtn');
    els.pendingLogoutDiscardBtn = document.getElementById('pendingLogoutDiscardBtn');
  }

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      try {
        window.lucide.createIcons();
      } catch (err) {
        console.warn('Lucide icon refresh warning:', err);
      }
    }
  }

  function clearAlert() {
    if (!els.authAlert) return;
    els.authAlert.textContent = '';
    els.authAlert.className = 'auth-alert';
    els.authAlert.hidden = true;
  }

  function showAlert(message, type = 'error') {
    if (!els.authAlert) return;
    const allowedType = type === 'success' || type === 'info' ? type : 'error';
    els.authAlert.textContent = String(message || 'An unexpected error occurred.');
    els.authAlert.className = `auth-alert is-${allowedType}`;
    els.authAlert.hidden = false;
  }

  function resetPasswordFieldVisibility() {
    if (!els.authCard) return;
    const toggles = els.authCard.querySelectorAll('.auth-pw-toggle');
    toggles.forEach((btn) => {
      const targetId = btn.getAttribute('data-target');
      const input = targetId ? document.getElementById(targetId) : null;
      if (input && input.type !== 'password') {
        input.type = 'password';
      }
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-label', targetId && targetId.includes('Confirm') ? 'Show confirm password' : 'Show password');
      btn.setAttribute('title', 'Show password');
      btn.innerHTML = '<i data-lucide="eye"></i>';
    });
    refreshIcons();
  }

  function clearSensitiveInputs() {
    const pwIds = [
      els.loginPassword,
      els.signupPassword,
      els.signupConfirmPassword,
      els.newPassword,
      els.confirmNewPassword
    ];
    pwIds.forEach((input) => {
      if (input) input.value = '';
    });
    resetPasswordFieldVisibility();
  }

  function setView(viewName, options = {}) {
    const targetView = els.views[viewName] ? viewName : 'login';
    currentView = targetView;

    Object.entries(els.views).forEach(([name, node]) => {
      if (node) {
        node.hidden = name !== targetView;
      }
    });

    if (!options.preserveAlert) {
      clearAlert();
    }

    resetPasswordFieldVisibility();
    refreshIcons();
  }

  function showAuthScreen(viewName, options = {}) {
    document.body.classList.remove('waylo-authenticated', 'waylo-auth-pending');
    if (els.authScreen) {
      els.authScreen.hidden = false;
    }
    setView(viewName || currentView || 'login', options);
  }

  function showDashboard() {
    document.body.classList.remove('waylo-auth-pending');
    document.body.classList.add('waylo-authenticated');
    if (els.authScreen) {
      els.authScreen.hidden = true;
    }
    clearAlert();
    clearSensitiveInputs();
  }

  function setBusy(busy, activeBtn, busyLabel) {
    isBusy = Boolean(busy);
    const submitButtons = [
      els.loginSubmitBtn,
      els.signupSubmitBtn,
      els.forgotSubmitBtn,
      els.updatePwSubmitBtn,
      els.resendVerifyBtn
    ];

    submitButtons.forEach((btn) => {
      if (!btn) return;
      if (!btn.dataset.defaultText) {
        btn.dataset.defaultText = btn.textContent.trim();
      }
      if (isBusy) {
        btn.disabled = true;
      } else if (btn === els.resendVerifyBtn && resendCooldownRemaining > 0) {
        btn.disabled = true;
      } else {
        btn.disabled = false;
        btn.textContent = btn.dataset.defaultText;
      }
    });

    if (isBusy && activeBtn && busyLabel) {
      activeBtn.textContent = busyLabel;
    }
  }

  function updateResendButtonState() {
    if (!els.resendVerifyBtn) return;
    if (!els.resendVerifyBtn.dataset.defaultText) {
      els.resendVerifyBtn.dataset.defaultText = els.resendVerifyBtn.textContent.trim();
    }
    if (resendCooldownRemaining > 0) {
      els.resendVerifyBtn.disabled = true;
      els.resendVerifyBtn.textContent = `Resend verification email (${resendCooldownRemaining}s)`;
    } else {
      els.resendVerifyBtn.disabled = isBusy;
      els.resendVerifyBtn.textContent = els.resendVerifyBtn.dataset.defaultText;
    }
  }

  function stopResendCooldown() {
    if (resendTimerId) {
      clearInterval(resendTimerId);
      resendTimerId = null;
    }
    resendCooldownRemaining = 0;
    updateResendButtonState();
  }

  function startResendCooldown(seconds = RESEND_COOLDOWN_SECONDS) {
    stopResendCooldown();
    resendCooldownRemaining = Math.max(1, Number(seconds) || RESEND_COOLDOWN_SECONDS);
    updateResendButtonState();
    resendTimerId = setInterval(() => {
      resendCooldownRemaining -= 1;
      if (resendCooldownRemaining <= 0) {
        stopResendCooldown();
      } else {
        updateResendButtonState();
      }
    }, 1000);
  }

  function updateVerifyDescription(email) {
    if (!els.verifyDesc) return;
    if (email) {
      els.verifyDesc.textContent = `We sent a verification link to ${email}. Please open that link to activate your account before signing in.`;
    } else {
      els.verifyDesc.textContent = 'We sent a verification link to your email address. Please open that link to activate your account before signing in.';
    }
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
  }

  function getRedirectUrl() {
    return `${window.location.origin}${window.location.pathname}`;
  }

  function parseUrlAuthSignals() {
    const searchParams = new URLSearchParams(window.location.search || '');
    const hashRaw = (window.location.hash || '').replace(/^#/, '');
    const hashParams = new URLSearchParams(hashRaw);

    const type = hashParams.get('type') || searchParams.get('type') || '';
    const error = hashParams.get('error') || searchParams.get('error') || '';
    const errorDescription = hashParams.get('error_description') || searchParams.get('error_description') || '';

    return {
      isRecovery: type.toLowerCase() === 'recovery',
      isSignupConfirm: type.toLowerCase() === 'signup' || type.toLowerCase() === 'email',
      error,
      errorDescription
    };
  }

  function clearUrlAuthParams() {
    if (window.location.hash || window.location.search) {
      try {
        window.history.replaceState(null, '', window.location.pathname);
      } catch (err) {
        console.warn('Unable to clean URL auth parameters:', err);
      }
    }
  }

  function formatAuthError(error, context) {
    const raw = String((error && (error.message || error.error_description)) || error || '').trim();
    const lower = raw.toLowerCase();

    if (!raw) {
      return 'Something went wrong while communicating with the authentication service.';
    }
    if (lower.includes('invalid login credentials') || lower.includes('invalid_credentials')) {
      return 'Incorrect email or password. Please check your credentials and try again.';
    }
    if (lower.includes('email not confirmed')) {
      return 'Please verify your email address before signing in.';
    }
    if (lower.includes('user already registered') || lower.includes('already been registered')) {
      return 'An account with this email already exists. Please sign in instead.';
    }
    if (lower.includes('password should be at least') || lower.includes('weak_password')) {
      return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
    }
    if (lower.includes('rate limit') || lower.includes('too many requests') || lower.includes('over_email_send_rate_limit')) {
      return 'Too many requests right now. Please wait a moment and try again.';
    }
    if (lower.includes('auth session missing') || lower.includes('session not found') || lower.includes('expired')) {
      if (context === 'update-password') {
        return 'Your password reset link is invalid or expired. Please request a new reset link.';
      }
      return 'Your session has expired. Please sign in again.';
    }
    if (lower.includes('unable to validate email') || lower.includes('invalid email')) {
      return 'Please enter a valid email address.';
    }
    if (lower.includes('failed to fetch') || lower.includes('network')) {
      return 'Network error while connecting to Supabase. Please check your internet connection.';
    }
    return raw;
  }

  async function ensureProfileAndSettings(client, user) {
    const metadata = user.user_metadata || {};
    const fallbackName = String(
      metadata.full_name ||
      metadata.name ||
      (user.email ? user.email.split('@')[0] : 'Friend')
    ).trim() || 'Friend';

    let displayName = fallbackName;
    let aiPersonalizationEnabled = false;

    try {
      const { data: existingProfile, error: profSelectError } = await client
        .from('profiles')
        .select('user_id, display_name')
        .eq('user_id', user.id)
        .maybeSingle();

      if (profSelectError) {
        console.warn('profiles select warning:', profSelectError.message || profSelectError);
      } else if (existingProfile) {
        if (existingProfile.display_name && String(existingProfile.display_name).trim()) {
          displayName = String(existingProfile.display_name).trim();
        }
      } else {
        const { data: insertedProfile, error: profInsertError } = await client
          .from('profiles')
          .upsert(
            { user_id: user.id, display_name: fallbackName },
            { onConflict: 'user_id', ignoreDuplicates: true }
          )
          .select('user_id, display_name')
          .maybeSingle();

        if (profInsertError) {
          console.warn('profiles init warning:', profInsertError.message || profInsertError);
        } else if (insertedProfile && insertedProfile.display_name) {
          displayName = String(insertedProfile.display_name).trim();
        }
      }
    } catch (err) {
      console.warn('profiles initialization failed cleanly:', err);
    }

    try {
      const { data: existingSettings, error: settingsSelectError } = await client
        .from('user_settings')
        .select('user_id, ai_personalization_enabled')
        .eq('user_id', user.id)
        .maybeSingle();

      if (settingsSelectError) {
        console.warn('user_settings select warning:', settingsSelectError.message || settingsSelectError);
      } else if (existingSettings) {
        aiPersonalizationEnabled = Boolean(existingSettings.ai_personalization_enabled);
      } else {
        const { data: insertedSettings, error: settingsInsertError } = await client
          .from('user_settings')
          .upsert(
            { user_id: user.id, ai_personalization_enabled: false },
            { onConflict: 'user_id', ignoreDuplicates: true }
          )
          .select('user_id, ai_personalization_enabled')
          .maybeSingle();

        if (settingsInsertError) {
          console.warn('user_settings init warning:', settingsInsertError.message || settingsInsertError);
        } else if (insertedSettings) {
          aiPersonalizationEnabled = Boolean(insertedSettings.ai_personalization_enabled);
        }
      }
    } catch (err) {
      console.warn('user_settings initialization failed cleanly:', err);
    }

    return { displayName, aiPersonalizationEnabled };
  }

  function clearWorkspaceState() {
    if (window.WayloAppSession && typeof window.WayloAppSession.clearUserSession === 'function') {
      window.WayloAppSession.clearUserSession();
    }
  }

  async function handleAuthenticatedSession(client, session, eventName) {
    if (!session || !session.user) {
      handleSignedOut();
      return;
    }

    if (eventName === 'PASSWORD_RECOVERY' || isRecoveryMode) {
      isRecoveryMode = true;
      clearWorkspaceState();
      activeSessionUserId = null;
      showAuthScreen('update-password', { preserveAlert: Boolean(els.authAlert && !els.authAlert.hidden) });
      return;
    }

    const user = session.user;
    if (
      activeSessionUserId === user.id &&
      document.body.classList.contains('waylo-authenticated')
    ) {
      return;
    }

    if (pendingActivationPromise && pendingActivationUserId === user.id) {
      return pendingActivationPromise;
    }

    if (activeSessionUserId && activeSessionUserId !== user.id) {
      clearWorkspaceState();
      activeSessionUserId = null;
    }

    const myNonce = ++activationNonce;
    pendingActivationUserId = user.id;
    pendingActivationPromise = (async () => {
      try {
        const userBootData = await ensureProfileAndSettings(client, user);

        // Confirm session was not logged out or switched mid-flight
        if (myNonce !== activationNonce || isRecoveryMode) {
          if (isRecoveryMode) {
            clearWorkspaceState();
            activeSessionUserId = null;
            showAuthScreen('update-password');
          }
          return;
        }

        activeSessionUserId = user.id;
        pendingVerificationEmail = '';
        stopResendCooldown();

        if (window.WayloAppSession && typeof window.WayloAppSession.activateUserSession === 'function') {
          window.WayloAppSession.activateUserSession({
            userId: user.id,
            displayName: userBootData.displayName,
            aiPersonalizationEnabled: userBootData.aiPersonalizationEnabled
          });
        }

        showDashboard();
      } finally {
        if (pendingActivationUserId === user.id && myNonce === activationNonce) {
          pendingActivationUserId = null;
          pendingActivationPromise = null;
        }
      }
    })();

    return pendingActivationPromise;
  }

  function handleSignedOut(options = {}) {
    closePendingLogoutModal();
    activationNonce += 1;
    pendingActivationUserId = null;
    pendingActivationPromise = null;
    activeSessionUserId = null;
    clearWorkspaceState();
    clearSensitiveInputs();

    if (isRecoveryMode) {
      showAuthScreen('update-password', { preserveAlert: true });
      return;
    }

    const shouldPreserve = Boolean(options.preserveAlert) || preserveNextSignOutAlert;
    preserveNextSignOutAlert = false;
    const nextView = options.view || (currentView === 'verify' && pendingVerificationEmail ? 'verify' : 'login');
    showAuthScreen(nextView, { preserveAlert: shouldPreserve });
  }

  function renderWakingState({ error = false, title = 'Waking up your workspace...', description = 'Connecting to Waylo. This can take a few seconds after inactivity.', hint = '', showRetry = false } = {}) {
    if (els.wakingView) {
      els.wakingView.classList.toggle('is-error', Boolean(error));
    }
    if (els.wakingTitle) {
      els.wakingTitle.textContent = title;
    }
    if (els.wakingDesc) {
      els.wakingDesc.textContent = description;
    }
    if (els.wakingHint) {
      const cleanHint = String(hint || '').trim();
      els.wakingHint.textContent = cleanHint;
      els.wakingHint.hidden = !cleanHint;
    }
    if (els.retryConnectBtn) {
      els.retryConnectBtn.hidden = !showRetry;
      els.retryConnectBtn.disabled = false;
      els.retryConnectBtn.textContent = 'Retry connection';
    }
  }

  function getFriendlyInitFailureInfo() {
    if (!window.WayloSupabase || typeof window.WayloSupabase.initAsync !== 'function') {
      return {
        isConfigError: true,
        title: 'Authentication unavailable',
        description: 'Authentication service is unavailable. Please reload the page.'
      };
    }

    const kind = typeof window.WayloSupabase.getLastErrorKind === 'function'
      ? window.WayloSupabase.getLastErrorKind()
      : 'none';
    const rawReason = typeof window.WayloSupabase.getLastError === 'function'
      ? window.WayloSupabase.getLastError()
      : null;

    if (kind === 'backend_unavailable') {
      return {
        isConfigError: false,
        title: 'Workspace is still waking up',
        description: rawReason || 'Unable to reach the Waylo server right now. It may still be waking up after inactivity.'
      };
    }

    return {
      isConfigError: true,
      title: 'Workspace configuration issue',
      description: rawReason || 'Supabase configuration is missing. Check your Supabase project URL and publishable key.'
    };
  }

  async function ensureAuthClientReady(options = {}) {
    if (authClient) return authClient;
    if (!window.WayloSupabase || typeof window.WayloSupabase.initAsync !== 'function') {
      if (!options.suppressAlert) {
        showAlert('Authentication service is unavailable. Please reload the page.', 'error');
      }
      return null;
    }

    if (pendingClientInitPromise) {
      return pendingClientInitPromise;
    }

    let unsubscribeStatus = null;
    pendingClientInitPromise = (async () => {
      try {
        if (typeof window.WayloSupabase.onInitStatusChange === 'function') {
          unsubscribeStatus = window.WayloSupabase.onInitStatusChange((status) => {
            if (!status || !els.wakingView || els.wakingView.hidden || els.wakingView.classList.contains('is-error')) {
              return;
            }
            if (status.phase === 'waking' && status.message && els.wakingHint) {
              els.wakingHint.textContent = status.message;
              els.wakingHint.hidden = false;
            }
          });
        }

        const client = await window.WayloSupabase.initAsync();
        if (!client) {
          if (!options.suppressAlert) {
            const info = getFriendlyInitFailureInfo();
            showAlert(info.description, 'error');
          }
          return null;
        }
        authClient = client;
        return client;
      } finally {
        if (typeof unsubscribeStatus === 'function') {
          try {
            unsubscribeStatus();
          } catch (_err) {
            // Ignore unsubscribe error
          }
        }
        pendingClientInitPromise = null;
      }
    })();

    return pendingClientInitPromise;
  }

  async function handleLoginSubmit(event) {
    event.preventDefault();
    if (isBusy) return;

    const email = (els.loginEmail ? els.loginEmail.value : '').trim();
    const password = els.loginPassword ? els.loginPassword.value : '';

    if (!isValidEmail(email)) {
      showAlert('Please enter a valid email address.', 'error');
      if (els.loginEmail) els.loginEmail.focus();
      return;
    }
    if (!password) {
      showAlert('Please enter your password.', 'error');
      if (els.loginPassword) els.loginPassword.focus();
      return;
    }

    clearAlert();
    setBusy(true, els.loginSubmitBtn, 'Signing in...');

    try {
      const client = await ensureAuthClientReady();
      if (!client) return;

      const { data, error } = await client.auth.signInWithPassword({ email, password });

      if (error) {
        const lower = String(error.message || '').toLowerCase();
        if (lower.includes('email not confirmed')) {
          pendingVerificationEmail = email;
          updateVerifyDescription(email);
          setView('verify', { preserveAlert: true });
          showAlert('Please verify your email address before signing in.', 'info');
          return;
        }
        showAlert(formatAuthError(error, 'login'), 'error');
        return;
      }

      if (data && data.session) {
        isRecoveryMode = false;
        await handleAuthenticatedSession(client, data.session, 'SIGNED_IN');
      } else {
        showAlert('Sign-in completed, but no active session was returned. Please check your email verification.', 'info');
      }
    } catch (err) {
      showAlert(formatAuthError(err, 'login'), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleSignupSubmit(event) {
    event.preventDefault();
    if (isBusy) return;

    const name = (els.signupName ? els.signupName.value : '').trim();
    const email = (els.signupEmail ? els.signupEmail.value : '').trim();
    const password = els.signupPassword ? els.signupPassword.value : '';
    const confirmPassword = els.signupConfirmPassword ? els.signupConfirmPassword.value : '';

    if (!name) {
      showAlert('Please enter your name.', 'error');
      if (els.signupName) els.signupName.focus();
      return;
    }
    if (!isValidEmail(email)) {
      showAlert('Please enter a valid email address.', 'error');
      if (els.signupEmail) els.signupEmail.focus();
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      showAlert(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`, 'error');
      if (els.signupPassword) els.signupPassword.focus();
      return;
    }
    if (password !== confirmPassword) {
      showAlert('Passwords do not match. Please re-enter them carefully.', 'error');
      if (els.signupConfirmPassword) els.signupConfirmPassword.focus();
      return;
    }

    clearAlert();
    setBusy(true, els.signupSubmitBtn, 'Creating account...');

    try {
      const client = await ensureAuthClientReady();
      if (!client) return;

      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name },
          emailRedirectTo: getRedirectUrl()
        }
      });

      if (error) {
        showAlert(formatAuthError(error, 'signup'), 'error');
        return;
      }

      // Supabase returns an empty identities array for existing verified users when email confirmation is enabled
      if (data && data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        showAlert('An account with this email may already exist. Try signing in or resetting your password.', 'info');
        return;
      }

      clearSensitiveInputs();

      if (data && data.session) {
        isRecoveryMode = false;
        await handleAuthenticatedSession(client, data.session, 'SIGNED_IN');
        return;
      }

      pendingVerificationEmail = email;
      updateVerifyDescription(email);
      setView('verify', { preserveAlert: true });
      showAlert('Account created! Please check your email and click the verification link before signing in.', 'success');
    } catch (err) {
      showAlert(formatAuthError(err, 'signup'), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleForgotSubmit(event) {
    event.preventDefault();
    if (isBusy) return;

    const email = (els.forgotEmail ? els.forgotEmail.value : '').trim();
    if (!isValidEmail(email)) {
      showAlert('Please enter a valid email address.', 'error');
      if (els.forgotEmail) els.forgotEmail.focus();
      return;
    }

    clearAlert();
    setBusy(true, els.forgotSubmitBtn, 'Sending reset link...');

    try {
      const client = await ensureAuthClientReady();
      if (!client) return;

      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: getRedirectUrl()
      });

      if (error) {
        showAlert(formatAuthError(error, 'forgot'), 'error');
        return;
      }

      showAlert(
        `If an account exists for ${email}, we have sent a password reset link. Check your inbox and open the link to continue.`,
        'success'
      );
    } catch (err) {
      showAlert(formatAuthError(err, 'forgot'), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdatePasswordSubmit(event) {
    event.preventDefault();
    if (isBusy) return;

    const newPassword = els.newPassword ? els.newPassword.value : '';
    const confirmNewPassword = els.confirmNewPassword ? els.confirmNewPassword.value : '';

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      showAlert(`New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`, 'error');
      if (els.newPassword) els.newPassword.focus();
      return;
    }
    if (newPassword !== confirmNewPassword) {
      showAlert('Passwords do not match. Please enter the same password twice.', 'error');
      if (els.confirmNewPassword) els.confirmNewPassword.focus();
      return;
    }

    clearAlert();
    setBusy(true, els.updatePwSubmitBtn, 'Updating password...');

    try {
      const client = await ensureAuthClientReady();
      if (!client) return;

      const { error } = await client.auth.updateUser({ password: newPassword });
      if (error) {
        showAlert(formatAuthError(error, 'update-password'), 'error');
        return;
      }

      isRecoveryMode = false;
      clearUrlAuthParams();
      clearSensitiveInputs();

      const { data: sessionData } = await client.auth.getSession();
      if (sessionData && sessionData.session) {
        await handleAuthenticatedSession(client, sessionData.session, 'USER_UPDATED');
        if (typeof window.showToast === 'function') {
          window.showToast('Password updated successfully.', 'success');
        }
      } else {
        setView('login', { preserveAlert: true });
        showAlert('Password updated successfully. Sign in with your new password.', 'success');
      }
    } catch (err) {
      showAlert(formatAuthError(err, 'update-password'), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleResendVerification() {
    if (isBusy || resendCooldownRemaining > 0) return;

    const targetEmail = (pendingVerificationEmail || (els.signupEmail && els.signupEmail.value) || (els.loginEmail && els.loginEmail.value) || '').trim();
    if (!isValidEmail(targetEmail)) {
      showAlert('Please return to Sign in or Create account and enter your email address.', 'error');
      return;
    }

    clearAlert();
    setBusy(true, els.resendVerifyBtn, 'Sending email...');

    try {
      const client = await ensureAuthClientReady();
      if (!client) return;

      const { error } = await client.auth.resend({
        type: 'signup',
        email: targetEmail,
        options: { emailRedirectTo: getRedirectUrl() }
      });

      if (error) {
        showAlert(formatAuthError(error, 'verify'), 'error');
        return;
      }

      pendingVerificationEmail = targetEmail;
      updateVerifyDescription(targetEmail);
      showAlert(`Verification email resent to ${targetEmail}.`, 'success');
      startResendCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      showAlert(formatAuthError(err, 'verify'), 'error');
    } finally {
      setBusy(false);
      updateResendButtonState();
    }
  }

  function formatPendingLogoutSummary(summary) {
    if (!summary || !summary.totalCount) return '0 unsynchronized records pending.';
    const parts = [];
    if (summary.focusCount > 0) {
      parts.push(`${summary.focusCount} focus session${summary.focusCount === 1 ? '' : 's'}`);
    }
    if (summary.aiConvCount > 0) {
      parts.push(`${summary.aiConvCount} AI conversation${summary.aiConvCount === 1 ? '' : 's'}`);
    }
    if (summary.aiMsgCount > 0) {
      parts.push(`${summary.aiMsgCount} AI message${summary.aiMsgCount === 1 ? '' : 's'}`);
    }
    const detail = parts.length > 0 ? `: ${parts.join(', ')}` : '';
    return `${summary.totalCount} unsynchronized record${summary.totalCount === 1 ? '' : 's'} waiting to sync${detail}.`;
  }

  function setPendingLogoutBusy(busy) {
    isPendingLogoutRetrying = Boolean(busy);
    if (els.pendingLogoutRetryBtn) {
      els.pendingLogoutRetryBtn.disabled = isPendingLogoutRetrying;
      els.pendingLogoutRetryBtn.textContent = isPendingLogoutRetrying ? 'Retrying sync...' : 'Retry sync';
    }
    if (els.pendingLogoutCancelBtn) {
      els.pendingLogoutCancelBtn.disabled = isPendingLogoutRetrying;
    }
    if (els.pendingLogoutDiscardBtn) {
      els.pendingLogoutDiscardBtn.disabled = isPendingLogoutRetrying;
    }
    if (els.closePendingLogoutModalBtn) {
      els.closePendingLogoutModalBtn.disabled = isPendingLogoutRetrying;
    }
  }

  function openPendingLogoutModal(userId, summary) {
    if (!els.pendingLogoutModal) return false;
    pendingLogoutUserId = userId;
    setPendingLogoutBusy(false);
    if (els.pendingLogoutSummaryChip) {
      els.pendingLogoutSummaryChip.textContent = formatPendingLogoutSummary(summary);
    }
    if (els.pendingLogoutStatusMsg) {
      els.pendingLogoutStatusMsg.textContent = '';
      els.pendingLogoutStatusMsg.hidden = true;
    }
    els.pendingLogoutModal.classList.add('show');
    els.pendingLogoutModal.setAttribute('aria-hidden', 'false');
    refreshIcons();
    if (els.pendingLogoutRetryBtn) {
      els.pendingLogoutRetryBtn.focus();
    }
    return true;
  }

  function closePendingLogoutModal() {
    pendingLogoutUserId = null;
    setPendingLogoutBusy(false);
    if (els.pendingLogoutStatusMsg) {
      els.pendingLogoutStatusMsg.textContent = '';
      els.pendingLogoutStatusMsg.hidden = true;
    }
    if (els.pendingLogoutModal) {
      els.pendingLogoutModal.classList.remove('show');
      els.pendingLogoutModal.setAttribute('aria-hidden', 'true');
    }
  }

  async function executeSignOut(options = {}) {
    const discardUserId = options && options.discardUserId ? String(options.discardUserId).trim() : '';
    if (
      discardUserId &&
      window.WayloAppSession &&
      typeof window.WayloAppSession.discardPendingWritesForUser === 'function'
    ) {
      window.WayloAppSession.discardPendingWritesForUser(discardUserId);
    }

    closePendingLogoutModal();
    if (els.profileDropdown) {
      els.profileDropdown.classList.remove('active');
    }
    if (els.profileTriggerBtn) {
      els.profileTriggerBtn.setAttribute('aria-expanded', 'false');
    }

    isRecoveryMode = false;
    pendingVerificationEmail = '';
    stopResendCooldown();
    clearUrlAuthParams();

    // Clear in-memory dashboard state immediately before locking the UI
    activeSessionUserId = null;
    clearWorkspaceState();
    clearSensitiveInputs();
    if (els.loginPassword) els.loginPassword.value = '';

    const hasAlert = Boolean(options && options.alertMessage);
    if (hasAlert) {
      preserveNextSignOutAlert = true;
      showAlert(options.alertMessage, options.alertType || 'info');
    }
    showAuthScreen('login', { preserveAlert: hasAlert });

    const client = await ensureAuthClientReady();
    if (!client) return;

    try {
      const { error } = await client.auth.signOut();
      if (error) {
        console.warn('Supabase signOut warning:', error.message || error);
      }
    } catch (err) {
      console.warn('Supabase signOut error:', err);
    }
  }

  async function handlePendingLogoutRetry() {
    if (isPendingLogoutRetrying) return;
    const targetUserId = pendingLogoutUserId || activeSessionUserId;
    if (!targetUserId || targetUserId !== activeSessionUserId) {
      closePendingLogoutModal();
      return;
    }

    if (els.pendingLogoutStatusMsg) {
      els.pendingLogoutStatusMsg.textContent = '';
      els.pendingLogoutStatusMsg.hidden = true;
    }
    setPendingLogoutBusy(true);

    let retryResult = null;
    try {
      if (
        window.WayloAppSession &&
        typeof window.WayloAppSession.retryPendingWritesForUser === 'function'
      ) {
        retryResult = await window.WayloAppSession.retryPendingWritesForUser(targetUserId);
      }
    } catch (err) {
      console.warn('Pending logout retry failed:', err);
    } finally {
      setPendingLogoutBusy(false);
    }

    if (activeSessionUserId !== targetUserId || !pendingLogoutUserId) {
      closePendingLogoutModal();
      return;
    }

    const afterSummary =
      retryResult && retryResult.summary
        ? retryResult.summary
        : window.WayloAppSession && typeof window.WayloAppSession.getPendingWriteSummary === 'function'
          ? window.WayloAppSession.getPendingWriteSummary(targetUserId)
          : { totalCount: 0, failedCount: 0, inFlightCount: 0 };

    if (afterSummary.totalCount === 0) {
      await executeSignOut({
        alertMessage: 'All pending changes were synced to your account. You have been signed out.',
        alertType: 'success'
      });
      return;
    }

    if (els.pendingLogoutSummaryChip) {
      els.pendingLogoutSummaryChip.textContent = formatPendingLogoutSummary(afterSummary);
    }
    if (els.pendingLogoutStatusMsg) {
      els.pendingLogoutStatusMsg.textContent =
        `Could not sync ${afterSummary.totalCount} pending record(s) yet. Please check your connection to retry again, cancel logout to keep your changes locally, or discard them and sign out.`;
      els.pendingLogoutStatusMsg.hidden = false;
    }
  }

  function handlePendingLogoutCancel() {
    if (isPendingLogoutRetrying) return;
    closePendingLogoutModal();
  }

  async function handlePendingLogoutDiscard() {
    if (isPendingLogoutRetrying) return;
    const targetUserId = pendingLogoutUserId || activeSessionUserId;
    if (!targetUserId || targetUserId !== activeSessionUserId) {
      closePendingLogoutModal();
      return;
    }
    await executeSignOut({
      discardUserId: targetUserId,
      alertMessage: 'Signed out. Unsynchronized local records were discarded from this browser for privacy.',
      alertType: 'info'
    });
  }

  async function handleLogoutClick() {
    if (isBusy || isPendingLogoutRetrying) return;

    if (els.profileDropdown) {
      els.profileDropdown.classList.remove('active');
    }
    if (els.profileTriggerBtn) {
      els.profileTriggerBtn.setAttribute('aria-expanded', 'false');
    }

    const logoutUserId = activeSessionUserId;
    const pendingSummary =
      logoutUserId &&
      window.WayloAppSession &&
      typeof window.WayloAppSession.getPendingWriteSummary === 'function'
        ? window.WayloAppSession.getPendingWriteSummary(logoutUserId)
        : { totalCount: 0, failedCount: 0, inFlightCount: 0 };

    if (logoutUserId && pendingSummary.totalCount > 0 && els.pendingLogoutModal) {
      openPendingLogoutModal(logoutUserId, pendingSummary);
      return;
    }

    await executeSignOut();
  }

  function handlePasswordToggleClick(event) {
    const toggleBtn = event.target.closest('.auth-pw-toggle');
    if (!toggleBtn) return;

    const targetId = toggleBtn.getAttribute('data-target');
    const input = targetId ? document.getElementById(targetId) : null;
    if (!input) return;

    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    toggleBtn.setAttribute('aria-pressed', showing ? 'false' : 'true');
    const showLabel = targetId && targetId.includes('Confirm') ? 'Show confirm password' : 'Show password';
    const hideLabel = targetId && targetId.includes('Confirm') ? 'Hide confirm password' : 'Hide password';
    toggleBtn.setAttribute('aria-label', showing ? showLabel : hideLabel);
    toggleBtn.setAttribute('title', showing ? 'Show password' : 'Hide password');
    toggleBtn.innerHTML = showing ? '<i data-lucide="eye"></i>' : '<i data-lucide="eye-off"></i>';
    refreshIcons();
  }

  function bindAuthEvents() {
    if (els.authCard) {
      els.authCard.addEventListener('click', handlePasswordToggleClick);
    }

    if (els.views.login) {
      els.views.login.addEventListener('submit', handleLoginSubmit);
    }
    if (els.views.signup) {
      els.views.signup.addEventListener('submit', handleSignupSubmit);
    }
    if (els.views.forgot) {
      els.views.forgot.addEventListener('submit', handleForgotSubmit);
    }
    if (els.views['update-password']) {
      els.views['update-password'].addEventListener('submit', handleUpdatePasswordSubmit);
    }

    if (els.goForgotBtn) {
      els.goForgotBtn.addEventListener('click', () => {
        if (els.loginEmail && els.forgotEmail && !els.forgotEmail.value && els.loginEmail.value) {
          els.forgotEmail.value = els.loginEmail.value.trim();
        }
        setView('forgot');
      });
    }
    if (els.goSignupBtn) {
      els.goSignupBtn.addEventListener('click', () => {
        setView('signup');
      });
    }
    if (els.goLoginFromSignupBtn) {
      els.goLoginFromSignupBtn.addEventListener('click', () => {
        setView('login');
      });
    }
    if (els.goLoginFromForgotBtn) {
      els.goLoginFromForgotBtn.addEventListener('click', () => {
        setView('login');
      });
    }
    if (els.goLoginFromVerifyBtn) {
      els.goLoginFromVerifyBtn.addEventListener('click', () => {
        pendingVerificationEmail = '';
        stopResendCooldown();
        setView('login');
      });
    }
    if (els.retryConnectBtn) {
      els.retryConnectBtn.addEventListener('click', handleRetryConnectClick);
    }
    if (els.resendVerifyBtn) {
      els.resendVerifyBtn.addEventListener('click', handleResendVerification);
    }
    if (els.cancelRecoveryBtn) {
      els.cancelRecoveryBtn.addEventListener('click', async () => {
        isRecoveryMode = false;
        clearUrlAuthParams();
        clearSensitiveInputs();
        setView('login');
        if (authClient) {
          try {
            await authClient.auth.signOut();
          } catch (err) {
            console.warn('Recovery cancel signOut warning:', err);
          }
        }
      });
    }
    if (els.menuLogoutBtn) {
      els.menuLogoutBtn.addEventListener('click', handleLogoutClick);
    }
    if (els.pendingLogoutRetryBtn) {
      els.pendingLogoutRetryBtn.addEventListener('click', handlePendingLogoutRetry);
    }
    if (els.pendingLogoutCancelBtn) {
      els.pendingLogoutCancelBtn.addEventListener('click', handlePendingLogoutCancel);
    }
    if (els.closePendingLogoutModalBtn) {
      els.closePendingLogoutModalBtn.addEventListener('click', handlePendingLogoutCancel);
    }
    if (els.pendingLogoutDiscardBtn) {
      els.pendingLogoutDiscardBtn.addEventListener('click', handlePendingLogoutDiscard);
    }
    if (els.pendingLogoutModal) {
      els.pendingLogoutModal.addEventListener('click', (event) => {
        if (event.target === els.pendingLogoutModal) {
          handlePendingLogoutCancel();
        }
      });
    }
    document.addEventListener('keydown', (event) => {
      if (
        event.key === 'Escape' &&
        els.pendingLogoutModal &&
        els.pendingLogoutModal.classList.contains('show')
      ) {
        handlePendingLogoutCancel();
      }
    });
  }

  async function handleRetryConnectClick() {
    if (pendingClientInitPromise) return;
    if (els.retryConnectBtn) {
      els.retryConnectBtn.disabled = true;
      els.retryConnectBtn.textContent = 'Retrying...';
    }
    await initializeAuthConnectionAndSession({ revealWakingImmediately: true });
  }

  async function completeAuthBootstrapWithClient(client, urlSignals) {
    if (authSubscription && typeof authSubscription.unsubscribe === 'function') {
      authSubscription.unsubscribe();
    }

    const { data: listenerData } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        isRecoveryMode = true;
        clearWorkspaceState();
        activeSessionUserId = null;
        showAuthScreen('update-password');
        return;
      }
      if (event === 'SIGNED_OUT') {
        handleSignedOut();
        return;
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        if (session) {
          handleAuthenticatedSession(client, session, event);
        }
      }
    });

    if (listenerData && listenerData.subscription) {
      authSubscription = listenerData.subscription;
    }

    if (urlSignals && (urlSignals.error || urlSignals.errorDescription)) {
      const msg = formatAuthError(urlSignals.errorDescription || urlSignals.error, urlSignals.isRecovery ? 'update-password' : 'login');
      clearUrlAuthParams();
      isRecoveryMode = false;
      showAuthScreen('login');
      showAlert(msg, 'error');
      return;
    }

    try {
      const sessionPromise = client.auth.getSession();
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Authentication session check timed out.')), 15000);
      });
      const { data, error } = await Promise.race([sessionPromise, timeoutPromise]);
      if (error) {
        showAuthScreen('login');
        showAlert(formatAuthError(error, 'login'), 'error');
        return;
      }

      const session = data && data.session ? data.session : null;
      if (isRecoveryMode) {
        if (session) {
          showAuthScreen('update-password');
        } else {
          isRecoveryMode = false;
          showAuthScreen('login');
          showAlert('Your password reset link is invalid or expired. Please request a new reset link.', 'error');
        }
        return;
      }

      if (session && session.user) {
        await handleAuthenticatedSession(client, session, 'INITIAL_SESSION');
        if (urlSignals && urlSignals.isSignupConfirm) {
          clearUrlAuthParams();
        }
      } else {
        handleSignedOut();
        if (urlSignals && urlSignals.isSignupConfirm) {
          clearUrlAuthParams();
          showAlert('Your email has been verified. Sign in to open your workspace.', 'success');
        }
      }
    } catch (err) {
      showAuthScreen('login');
      showAlert(formatAuthError(err, 'login'), 'error');
    }
  }

  async function initializeAuthConnectionAndSession(options = {}) {
    const syncClient = (window.WayloSupabase && typeof window.WayloSupabase.getClient === 'function')
      ? window.WayloSupabase.getClient()
      : null;
    if (syncClient) {
      authClient = syncClient;
      await completeAuthBootstrapWithClient(syncClient, initialUrlSignals);
      return true;
    }

    const revealImmediately = Boolean(options && options.revealWakingImmediately);
    let wakingTimerId = null;

    const showWakingProgress = () => {
      renderWakingState({
        error: false,
        title: 'Waking up your workspace...',
        description: 'Connecting to Waylo. This can take a few seconds after inactivity.',
        hint: '',
        showRetry: false
      });
      showAuthScreen('waking');
    };

    if (revealImmediately) {
      showWakingProgress();
    } else {
      wakingTimerId = setTimeout(() => {
        wakingTimerId = null;
        if (!authClient) {
          showWakingProgress();
        }
      }, WAKING_REVEAL_DELAY_MS);
    }

    let client = null;
    try {
      client = await ensureAuthClientReady({ suppressAlert: true });
    } finally {
      if (wakingTimerId !== null) {
        clearTimeout(wakingTimerId);
        wakingTimerId = null;
      }
    }

    if (!client) {
      const info = getFriendlyInitFailureInfo();
      if (els.wakingView) {
        renderWakingState({
          error: true,
          title: info.title,
          description: info.description,
          hint: '',
          showRetry: true
        });
        showAuthScreen('waking');
      } else {
        showAuthScreen('login', { preserveAlert: true });
        showAlert(info.description, 'error');
      }
      return false;
    }

    await completeAuthBootstrapWithClient(client, initialUrlSignals);
    return true;
  }

  async function bootstrapAuth() {
    cacheElements();
    if (!authEventsBound) {
      bindAuthEvents();
      authEventsBound = true;
    }
    refreshIcons();

    if (!initialUrlSignals) {
      initialUrlSignals = parseUrlAuthSignals();
      if (initialUrlSignals.isRecovery) {
        isRecoveryMode = true;
      }
    }

    await initializeAuthConnectionAndSession({ revealWakingImmediately: false });
  }

  function getJwtExpSeconds(token) {
    if (typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    try {
      const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
      const payload = JSON.parse(atob(padded));
      return typeof payload.exp === 'number' ? payload.exp : null;
    } catch (_err) {
      return null;
    }
  }

  async function getAccessToken(options = {}) {
    const forceRefresh = Boolean(options && options.forceRefresh);
    const expectedUserId = activeSessionUserId;
    if (!expectedUserId || isRecoveryMode) return null;

    const client = authClient || (window.WayloSupabase && typeof window.WayloSupabase.getClient === 'function'
      ? window.WayloSupabase.getClient()
      : null);
    if (!client || !client.auth) return null;

    if (!forceRefresh) {
      try {
        const { data, error } = await client.auth.getSession();
        if (activeSessionUserId !== expectedUserId || isRecoveryMode) return null;
        const session = data && data.session ? data.session : null;
        if (!error && session && session.access_token && session.user && session.user.id === expectedUserId) {
          const expSec = Number(session.expires_at) || getJwtExpSeconds(session.access_token);
          const nowSec = Math.floor(Date.now() / 1000);
          if (!expSec || expSec > nowSec + 30) {
            return session.access_token;
          }
        }
      } catch (_err) {
        // Fall through to refreshSession
      }
    }

    if (typeof client.auth.refreshSession !== 'function') {
      return null;
    }

    if (pendingRefreshPromise && pendingRefreshUserId === expectedUserId) {
      return pendingRefreshPromise;
    }

    pendingRefreshUserId = expectedUserId;
    pendingRefreshPromise = (async () => {
      try {
        const { data: refData, error: refError } = await client.auth.refreshSession();
        if (activeSessionUserId !== expectedUserId || isRecoveryMode) return null;
        const refSession = refData && refData.session ? refData.session : null;
        if (refError || !refSession || !refSession.access_token) {
          return null;
        }
        if (refSession.user && refSession.user.id !== expectedUserId) {
          return null;
        }
        return refSession.access_token;
      } catch (_err) {
        return null;
      } finally {
        if (pendingRefreshUserId === expectedUserId) {
          pendingRefreshUserId = null;
          pendingRefreshPromise = null;
        }
      }
    })();

    return pendingRefreshPromise;
  }

  async function handleSessionExpired(message = 'Your session has expired. Please sign in again.') {
    closePendingLogoutModal();
    if (els.profileDropdown) {
      els.profileDropdown.classList.remove('active');
    }
    if (els.profileTriggerBtn) {
      els.profileTriggerBtn.setAttribute('aria-expanded', 'false');
    }

    activationNonce += 1;
    pendingActivationUserId = null;
    pendingActivationPromise = null;
    pendingRefreshUserId = null;
    pendingRefreshPromise = null;
    activeSessionUserId = null;
    isRecoveryMode = false;
    pendingVerificationEmail = '';
    stopResendCooldown();
    clearUrlAuthParams();
    clearWorkspaceState();
    clearSensitiveInputs();

    preserveNextSignOutAlert = true;
    showAuthScreen('login', { preserveAlert: true });
    showAlert(message, 'info');

    if (authClient && authClient.auth && typeof authClient.auth.signOut === 'function') {
      try {
        await authClient.auth.signOut();
      } catch (_err) {
        // Ignore network errors while clearing expired local session
      }
    }
    preserveNextSignOutAlert = false;
  }

  window.WayloAuth = {
    getCurrentUserId: () => activeSessionUserId,
    getAccessToken,
    handleSessionExpired,
    setView,
    signOut: handleLogoutClick
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrapAuth);
  } else {
    bootstrapAuth();
  }
})();
