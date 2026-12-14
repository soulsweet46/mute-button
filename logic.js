// Mute Button: logic that does not touch the DOM, so tests can exercise it against Luna.MockEngine.
//
// The button acts on LUNA's focused channel: the track (or bus) the user last selected, the one
// LUNA's Focus channel strip shows. It never falls back to another channel, so with nothing
// selected the button does nothing rather than mute a track the user did not pick.

const AddOnLogic = {
  /** The channel the button acts on, or undefined when nothing is focused. */
  target(session) {
    return session.focusedChannel.value;
  },

  /** What the button shows: the channel's name and whether it is muted. */
  state(session) {
    const channel = AddOnLogic.target(session);
    if (!channel) return { available: false, name: '', muted: false };
    return {
      available: true,
      name: channel.name.value ?? channel.id,
      muted: channel.mute.on,
    };
  },

  /** Flip mute on the focused channel: one click, one undo step. Returns false if none. */
  async toggleMute(session) {
    const channel = AddOnLogic.target(session);
    if (!channel) return false;
    await channel.loadStrip();
    await channel.mute.toggle();
    return true;
  },
};

globalThis.AddOnLogic = AddOnLogic;
