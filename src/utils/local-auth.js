/**
 * CyberShield 360 — Zero-Cost Local Account & Guest Gate (localStorage + SHA-256)
 * Stores only salted SHA-256 password digests locally; never stores plaintext passwords.
 */

import { sanitizeLisaName } from '../voice-agent/lisaMemory.js';

const ACCOUNTS_KEY = 'cybershield360_local_accounts_v1';
const SESSION_KEY = 'cybershield360_local_session_v1';
const GATE_DISMISSED_KEY = 'cybershield360_auth_gate_dismissed_v1';

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function generateSaltHex() {
  const bytes = new Uint8Array(16);
  if (window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input) {
  if (window.crypto?.subtle) {
    const buf = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Minimal deterministic fallback if crypto.subtle is unavailable in an insecure context
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return `fb-${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export function getLocalSession() {
  const sess = readJson(SESSION_KEY, null);
  if (!sess || !sess.identifier) return null;
  return {
    id: `local:${sess.identifier}`,
    identifier: String(sess.identifier),
    email: String(sess.identifier),
    name: sanitizeLisaName(sess.name) || String(sess.name || 'CyberShield Learner'),
    signedInAt: sess.signedInAt || Date.now(),
    isLocal: true,
  };
}

export function hasDismissedAuthGate() {
  try {
    return window.sessionStorage.getItem(GATE_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markAuthGateDismissed() {
  try {
    window.sessionStorage.setItem(GATE_DISMISSED_KEY, '1');
  } catch {
    // Ignore
  }
}

export async function createLocalAccount({ name, identifier, password }) {
  const cleanName = sanitizeLisaName(name);
  const rawName = String(name || '').trim();
  const displayName = cleanName || rawName.slice(0, 40);
  const cleanId = String(identifier || '').trim();
  const idKey = cleanId.toLowerCase();

  if (!displayName || displayName.length < 2) {
    return { user: null, error: new Error('Please enter your name (at least 2 characters).') };
  }
  if (!cleanId || cleanId.length < 3 || /\s/.test(cleanId)) {
    return { user: null, error: new Error('Please enter a valid email or username (no spaces).') };
  }
  if (!password || password.length < 6) {
    return { user: null, error: new Error('Password must be at least 6 characters long.') };
  }

  const accounts = readJson(ACCOUNTS_KEY, {});
  if (accounts[idKey]) {
    return { user: null, error: new Error('An account with this email/username already exists. Please Sign In.') };
  }

  const salt = generateSaltHex();
  const passwordHash = await sha256Hex(`${salt}:${password}`);

  accounts[idKey] = {
    name: displayName,
    identifier: cleanId,
    salt,
    passwordHash,
    createdAt: Date.now(),
  };
  writeJson(ACCOUNTS_KEY, accounts);

  const sessionObj = {
    name: displayName,
    identifier: cleanId,
    signedInAt: Date.now(),
  };
  writeJson(SESSION_KEY, sessionObj);
  markAuthGateDismissed();

  return {
    user: getLocalSession(),
    error: null,
  };
}

export async function signInLocalAccount({ identifier, password }) {
  const cleanId = String(identifier || '').trim();
  const idKey = cleanId.toLowerCase();

  if (!cleanId || !password) {
    return { user: null, error: new Error('Enter both your email/username and password.') };
  }

  const accounts = readJson(ACCOUNTS_KEY, {});
  const record = accounts[idKey];
  if (!record || !record.salt || !record.passwordHash) {
    return { user: null, error: new Error('Incorrect email/username or password.') };
  }

  const attemptHash = await sha256Hex(`${record.salt}:${password}`);
  if (attemptHash !== record.passwordHash) {
    return { user: null, error: new Error('Incorrect email/username or password.') };
  }

  const sessionObj = {
    name: record.name,
    identifier: record.identifier,
    signedInAt: Date.now(),
  };
  writeJson(SESSION_KEY, sessionObj);
  markAuthGateDismissed();

  return {
    user: getLocalSession(),
    error: null,
  };
}

export function signOutLocalAccount() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}
