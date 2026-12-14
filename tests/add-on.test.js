// Runs against Luna.MockEngine: no LUNA needed. `npm test`.
import { describe, expect, it } from 'vitest';
import { Luna } from '@uaudio/luna-builder-sdk';

globalThis.Luna = Luna; // logic.js is a classic script that reads the Luna global
await import('../logic.js');
const logic = globalThis.AddOnLogic;

async function connected() {
  const engine = new Luna.MockEngine();
  engine.addSession('abc', { name: 'Demo', tracks: ['Vocal', 'Bass', 'Drums'] });
  await engine.settled();
  const luna = await Luna.connect({ port_: engine.port() });
  const session = await luna.session();
  await Promise.all(session.tracks.items.map((t) => t.loadStrip()));
  return { engine, luna, session };
}

async function focus(engine, session, name) {
  const track = session.visibleTracks.find((t) => t.name.value === name);
  await session.context.lastSelectedTrack.set(track.id);
  await engine.settled();
  return track;
}

describe('Mute Button', () => {
  it('is unavailable and does nothing with no track focused', async () => {
    const { engine, session } = await connected();
    expect(logic.state(session)).toEqual({ available: false, name: '', muted: false });
    expect(await logic.toggleMute(session)).toBe(false);
    await engine.settled();
    expect(session.visibleTracks.map((t) => t.mute.on)).toEqual([false, false, false]);
  });

  it('shows the focused track', async () => {
    const { engine, session } = await connected();
    await focus(engine, session, 'Bass');
    expect(logic.state(session)).toEqual({ available: true, name: 'Bass', muted: false });
  });

  it('mutes the focused track only, then unmutes it on a second press', async () => {
    const { engine, session } = await connected();
    await focus(engine, session, 'Bass');

    expect(await logic.toggleMute(session)).toBe(true);
    await engine.settled();
    expect(session.visibleTracks.map((t) => t.mute.on)).toEqual([false, true, false]);
    expect(logic.state(session).muted).toBe(true);

    await logic.toggleMute(session);
    await engine.settled();
    expect(session.visibleTracks.map((t) => t.mute.on)).toEqual([false, false, false]);
    expect(logic.state(session).muted).toBe(false);
  });

  it('touches the mute once per press so LUNA records one undo step each', async () => {
    const { engine, session } = await connected();
    await focus(engine, session, 'Vocal');
    await logic.toggleMute(session);
    await logic.toggleMute(session);
    await engine.settled();
    // `<control path>:on|off`, oldest first: one on/off pair per press.
    expect(engine.touches.map((t) => t.split(':').pop())).toEqual(['on', 'off', 'on', 'off']);
    expect(new Set(engine.touches.map((t) => t.replace(/:(on|off)$/, ''))).size).toBe(1);
  });

  it('follows the focus to another track', async () => {
    const { engine, session } = await connected();
    await focus(engine, session, 'Vocal');
    await logic.toggleMute(session);
    await focus(engine, session, 'Drums');
    await engine.settled();
    expect(logic.state(session)).toEqual({ available: true, name: 'Drums', muted: false });
    await logic.toggleMute(session);
    await engine.settled();
    expect(session.visibleTracks.map((t) => t.mute.on)).toEqual([true, false, true]);
  });
});
