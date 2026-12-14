// Mute Button: DOM wiring. Connects to LUNA, follows the focused session and its focused
// channel, and renders what logic.js computes. Every listener returned by onChange is kept so
// it can be released when the session or the channel changes.

const $ = (id) => document.getElementById(id);
let luna;
let session;
let sessionReleases = [];
let channelReleases = [];
const releaseAll = (list) => {
  for (const u of list) u();
  list.length = 0;
};

function render() {
  const button = $('mute');
  const label = $('track');
  if (!session) {
    button.disabled = true;
    button.classList.remove('on');
    button.textContent = 'MUTE';
    label.textContent = 'No session open';
    return;
  }
  const s = AddOnLogic.state(session);
  button.disabled = !s.available;
  button.classList.toggle('on', s.muted);
  button.textContent = s.muted ? 'MUTED' : 'MUTE';
  button.setAttribute('aria-pressed', String(s.muted));
  label.textContent = s.available ? s.name : 'Select a track in LUNA';
}

// Follow the focused channel: load its strip, then watch its name and mute.
async function bindChannel() {
  releaseAll(channelReleases);
  const channel = session && AddOnLogic.target(session);
  if (channel) {
    await channel.loadStrip();
    if (channel !== AddOnLogic.target(session)) return; // focus moved while loading
    channelReleases.push(channel.name.onChange(render));
    channelReleases.push(channel.mute.real.onChange(render));
  }
  render();
}

async function bindSession() {
  releaseAll(sessionReleases);
  releaseAll(channelReleases);
  session = luna.sessions.current();
  $('status').textContent = '';
  if (!session) return render();
  await session.ready();
  $('status').textContent = session.name.value ?? session.uid;
  sessionReleases.push(session.focusedChannel.onChange(bindChannel));
  await bindChannel();
}

async function connect() {
  $('mute').onclick = () => session && AddOnLogic.toggleMute(session);
  for (;;) {
    try {
      // Inside LUNA the page URL carries ?port=; in a browser this falls back to LUNA on
      // localhost.
      luna = await Luna.connect();
      break;
    } catch (e) {
      $('status').textContent = e instanceof Luna.NotRunning ? 'waiting for LUNA...' : e.message;
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  // LUNA's standard undo, redo, play and record keys for any key this page does not handle.
  Luna.bindShortcuts(luna);
  await luna.sessions.ready();
  luna.sessions.focused.onChange(bindSession);
  luna.sessions.items.onChange(bindSession);
  luna.status.onChange(() => {
    if (luna.status.value === 'disconnected') $('status').textContent = 'reconnecting...';
  });
  await bindSession();
}

connect();
