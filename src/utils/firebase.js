import { initializeApp, getApp, getApps } from 'firebase/app';
import {
  getAI,
  GoogleAIBackend,
  getGenerativeModel,
  getLiveGenerativeModel,
  ResponseModality,
  Schema,
} from 'firebase/ai';
import {
  CustomProvider,
  ReCaptchaEnterpriseProvider,
  initializeAppCheck,
} from 'firebase/app-check';

/**
 * Firebase & Firebase AI Logic Initialization
 * ---------------------------------------------------------------------------
 * Reads configuration exclusively from Vite environment variables, enforces
 * App Check (official debug provider on localhost dev only, reCAPTCHA
 * Enterprise in production), and exposes getGenerativeModel via GoogleAIBackend.
 */

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
};

const recaptchaEnterpriseSiteKey =
  import.meta.env.VITE_FIREBASE_RECAPTCHA_ENTERPRISE_SITE_KEY ||
  import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY ||
  '';

export const geminiModelName = String(
  import.meta.env.VITE_GEMINI_MODEL || 'gemini-helium'
).trim();

export const geminiLiveModelName = String(
  import.meta.env.VITE_GEMINI_LIVE_MODEL || 'gemini-4-live'
).trim();

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

function isLocalDevelopmentHost() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

const isDevDebugMode = Boolean(import.meta.env.DEV) && isLocalDevelopmentHost();

let firebaseApp = null;
let appCheckInstance = null;
let firebaseAI = null;
let appCheckStatus = 'uninitialized'; // 'debug' | 'recaptcha-enterprise' | 'unconfigured' | 'error' | 'uninitialized'
let appCheckErrorDetail = '';

function initAppCheckSafely(app) {
  if (!app || typeof window === 'undefined') return null;

  try {
    if (isDevDebugMode) {
      // Enable Firebase's official App Check debug token only in local development
      globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN = true;

      const provider = recaptchaEnterpriseSiteKey
        ? new ReCaptchaEnterpriseProvider(recaptchaEnterpriseSiteKey)
        : new CustomProvider({
            getToken: async () => {
              throw new Error(
                'App Check debug mode requires registering the console debug token in Firebase Console.'
              );
            },
          });

      const instance = initializeAppCheck(app, {
        provider,
        isTokenAutoRefreshEnabled: true,
      });

      appCheckStatus = 'debug';
      console.info(
        '[CYBERSHIELD 360 · LISA] Firebase App Check debug mode is active on localhost. ' +
          'Copy the "Firebase App Check debug token" logged by Firebase above and register it under ' +
          'Firebase Console > App Check > Apps > Manage debug tokens.'
      );
      return instance;
    }

    // Production: never enable debug tokens; require reCAPTCHA Enterprise site key
    if (!recaptchaEnterpriseSiteKey) {
      appCheckStatus = 'unconfigured';
      return null;
    }

    const instance = initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(recaptchaEnterpriseSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
    appCheckStatus = 'recaptcha-enterprise';
    return instance;
  } catch (err) {
    appCheckStatus = 'error';
    appCheckErrorDetail = err?.message || 'App Check initialization failed.';
    return null;
  }
}

if (isFirebaseConfigured) {
  try {
    firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
    appCheckInstance = initAppCheckSafely(firebaseApp);
    firebaseAI = getAI(firebaseApp, { backend: new GoogleAIBackend() });
  } catch (err) {
    appCheckStatus = 'error';
    appCheckErrorDetail = err?.message || 'Firebase initialization failed.';
    firebaseApp = null;
    firebaseAI = null;
  }
}

export function getFirebaseAIStatus() {
  return {
    isConfigured: isFirebaseConfigured,
    isAIReady: Boolean(firebaseAI),
    modelName: geminiModelName,
    liveModelName: geminiLiveModelName,
    isLiveSDKSupported: Boolean(
      firebaseAI && typeof getLiveGenerativeModel === 'function'
    ),
    appCheckStatus,
    appCheckErrorDetail,
    isDevDebugMode,
  };
}

export function createLisaGenerativeModel({ systemInstruction, generationConfig } = {}) {
  if (!firebaseAI) {
    return null;
  }

  return getGenerativeModel(firebaseAI, {
    model: geminiModelName,
    ...(systemInstruction ? { systemInstruction } : {}),
    ...(generationConfig ? { generationConfig } : {}),
  });
}

export function createLisaLiveModel({
  modelName = geminiLiveModelName,
  systemInstruction,
  generationConfig,
  tools,
  toolConfig,
} = {}) {
  if (!firebaseAI || typeof getLiveGenerativeModel !== 'function') {
    return null;
  }

  return getLiveGenerativeModel(firebaseAI, {
    model: modelName,
    ...(systemInstruction ? { systemInstruction } : {}),
    ...(generationConfig ? { generationConfig } : {}),
    ...(tools ? { tools } : {}),
    ...(toolConfig ? { toolConfig } : {}),
  });
}

export {
  firebaseApp,
  appCheckInstance,
  firebaseAI,
  ResponseModality,
  Schema,
};
