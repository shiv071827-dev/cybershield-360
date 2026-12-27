import { soundEngine } from '../utils/soundEngine.js';

export function initUiSoundControls() {
  const toggle = document.getElementById('ui-sound-toggle');
  const sync = () => {
    if (!toggle) return;
    const muted = soundEngine.isMuted();
    toggle.setAttribute('aria-pressed', String(!muted));
    toggle.querySelector('[data-ui-sound-label]').textContent = muted ? 'Muted' : 'Sounds On';
  };

  sync();
  toggle?.addEventListener('click', () => {
    const willUnmute = soundEngine.isMuted();
    soundEngine.toggleMute();
    sync();
    if (willUnmute) soundEngine.click();
  });

  document.addEventListener('click', (event) => {
    if (event.target.closest('button.btn--primary, .pager-btn, .complete-btn, .audience-tab, .seg-btn')) {
      soundEngine.click();
    }
  });
}
