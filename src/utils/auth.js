import { supabase, isSupabaseConfigured } from './supabase.js';

/**
 * Supabase Authentication Helper
 * ---------------------------------------------------------------------------
 * Wraps Supabase Auth email/password operations while preserving full guest
 * access when Supabase is not configured or when the user is signed out.
 */

export { isSupabaseConfigured };

export function formatAuthError(error, lang = 'en') {
  const raw = String(error?.message || '').toLowerCase();

  if (!isSupabaseConfigured || !supabase) {
    return lang === 'kn'
      ? 'ಖಾತೆ ಸೇವೆ ಕಾನ್ಫಿಗರ್ ಆಗಿಲ್ಲ. ನೀವು ಅತಿಥಿಯಾಗಿ ಕಲಿಕೆಯನ್ನು ಮುಂದುವರಿಸಬಹುದು.'
      : 'Account service is not configured in this environment. You can continue as a guest.';
  }

  if (raw.includes('email not confirmed')) {
    return lang === 'kn'
      ? 'ನಿಮ್ಮ ಇಮೇಲ್ ಇನ್ನೂ ದೃಢೀಕರಿಸಲ್ಪಟ್ಟಿಲ್ಲ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಇನ್‌ಬಾಕ್ಸ್ ಪರಿಶೀಲಿಸಿ ದೃಢೀಕರಣ ಲಿಂಕ್ ಕ್ಲಿಕ್ ಮಾಡಿ.'
      : 'Please confirm your email address first. Check your inbox (and spam folder) for the confirmation link.';
  }

  if (raw.includes('invalid login credentials')) {
    return lang === 'kn'
      ? 'ಇಮೇಲ್ ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್ ತಪ್ಪಾಗಿದೆ. ದಯವಿಟ್ಟು ಮರುಪರಿಶೀಲಿಸಿ.'
      : 'Incorrect email or password. Please check your details and try again.';
  }

  if (raw.includes('user already registered') || raw.includes('already exists')) {
    return lang === 'kn'
      ? 'ಈ ಇಮೇಲ್‌ನೊಂದಿಗೆ ಈಗಾಗಲೇ ಖಾತೆ ಇದೆ. ದಯವಿಟ್ಟು ಸೈನ್ ಇನ್ ಮಾಡಿ.'
      : 'An account with this email already exists. Try signing in instead.';
  }

  if (raw.includes('password') && (raw.includes('6') || raw.includes('short') || raw.includes('weak'))) {
    return lang === 'kn'
      ? 'ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 6 ಅಕ್ಷರಗಳಿರಬೇಕು.'
      : 'Password must be at least 6 characters long.';
  }

  if (raw.includes('invalid email') || raw.includes('unable to validate email')) {
    return lang === 'kn'
      ? 'ದಯವಿಟ್ಟು ಮಾನ್ಯವಾದ ಇಮೇಲ್ ವಿಳಾಸವನ್ನು ನಮೂದಿಸಿ.'
      : 'Please enter a valid email address.';
  }

  if (raw.includes('rate limit') || raw.includes('too many requests')) {
    return lang === 'kn'
      ? 'ಹಲವು ಪ್ರಯತ್ನಗಳಾಗಿವೆ. ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
      : 'Too many attempts. Please wait a moment before trying again.';
  }

  if (raw.includes('failed to fetch') || raw.includes('network')) {
    return lang === 'kn'
      ? 'ನೆಟ್‌ವರ್ಕ್ ದೋಷ. ನಿಮ್ಮ ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕವನ್ನು ಪರಿಶೀಲಿಸಿ.'
      : 'Network error while reaching the authentication server. Please check your connection.';
  }

  return error?.message || (lang === 'kn' ? 'ದೃಢೀಕರಣ ದೋಷ ಸಂಭವಿಸಿದೆ.' : 'Authentication failed. Please try again.');
}

function getEmailRedirectUrl() {
  if (typeof window === 'undefined') return undefined;
  return `${window.location.origin}${window.location.pathname}`;
}

export async function getCurrentSession() {
  if (!isSupabaseConfigured || !supabase) {
    return { session: null, user: null, error: null };
  }
  const { data, error } = await supabase.auth.getSession();
  return {
    session: data?.session ?? null,
    user: data?.session?.user ?? null,
    error,
  };
}

export function subscribeAuthState(callback) {
  if (!isSupabaseConfigured || !supabase) {
    return () => {};
  }
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    callback({
      event,
      session: session ?? null,
      user: session?.user ?? null,
    });
  });
  return () => {
    data?.subscription?.unsubscribe();
  };
}

export async function signUpWithEmail({ email, password }) {
  if (!isSupabaseConfigured || !supabase) {
    return {
      user: null,
      session: null,
      needsEmailConfirmation: false,
      error: new Error('Supabase is not configured.'),
    };
  }

  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      emailRedirectTo: getEmailRedirectUrl(),
    },
  });

  if (error) {
    return {
      user: null,
      session: null,
      needsEmailConfirmation: false,
      error,
    };
  }

  const user = data?.user ?? null;
  const session = data?.session ?? null;

  // When email confirmation is enabled and an email is already registered,
  // Supabase returns a user object with an empty identities array.
  if (user && Array.isArray(user.identities) && user.identities.length === 0) {
    return {
      user: null,
      session: null,
      needsEmailConfirmation: false,
      error: new Error('User already registered'),
    };
  }

  return {
    user,
    session,
    needsEmailConfirmation: Boolean(user && !session),
    error: null,
  };
}

export async function signInWithEmail({ email, password }) {
  if (!isSupabaseConfigured || !supabase) {
    return {
      user: null,
      session: null,
      error: new Error('Supabase is not configured.'),
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  return {
    user: data?.user ?? null,
    session: data?.session ?? null,
    error,
  };
}

export async function signOutUser() {
  if (!isSupabaseConfigured || !supabase) {
    return { error: null };
  }
  const { error } = await supabase.auth.signOut();
  return { error };
}
