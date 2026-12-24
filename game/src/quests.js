// quests.js — "The Lantern Errand": a six-step task chain that sends you
// across the whole vale — town → lighthouse → ruins → observatory →
// three beacons → home again. Also owns dialogue and NPC flavour lines.

import { LANDMARKS, BEACONS, SHARD_SPOTS, landmark } from './world-data.js';
import { spawnParticles, toast, firework } from './fx.js';
import { sfx } from './audio.js';

export const QUEST_TITLE = 'The Lantern Errand';
export const TOTAL_STAGES = 7;

const npcPos = (state, id) => state.npcs.find(n => n.id === id);

export function objective(state) {
  const q = state.quest;
  switch (q.stage) {
    case 0: { const n = npcPos(state, 'mara'); return { text: 'Speak with Elder Mara in Emberfall Town', x: n.x, y: n.y, label: 'Elder Mara' }; }
    case 1: { const n = npcPos(state, 'finn'); return { text: 'Deliver the lantern parcel to Keeper Finn', x: n.x, y: n.y, label: 'Gullcry Lighthouse' }; }
    case 2: { const l = landmark('ruins'); return { text: `Gather glowshards at the Sunken Ruins (${q.shards}/5)`, x: l.x, y: l.y, label: 'Sunken Ruins' }; }
    case 3: { const n = npcPos(state, 'finn'); return { text: 'Bring the glowshards back to Keeper Finn', x: n.x, y: n.y, label: 'Gullcry Lighthouse' }; }
    case 4: { const n = npcPos(state, 'lyra'); return { text: 'Carry the star chart to Astronomer Lyra', x: n.x, y: n.y, label: 'Starwatch Observatory' }; }
    case 5: {
      const next = BEACONS.find(b => !q.beacons.has(b.id)) || BEACONS[0];
      return { text: `Light the three signal beacons (${q.beacons.size}/3) — next: ${next.name}`, x: next.x, y: next.y, label: next.name };
    }
    case 6: { const n = npcPos(state, 'mara'); return { text: 'Return to Elder Mara — the vale is lit!', x: n.x, y: n.y, label: 'Emberfall Town' }; }
    default: return { text: 'Errand complete — explore the vale freely!', x: state.player.x, y: state.player.y, label: '' };
  }
}

// Which NPC (if any) currently wears the gold "!" quest marker.
export function questNpcId(state) {
  return { 0: 'mara', 1: 'finn', 3: 'finn', 4: 'lyra', 6: 'mara' }[state.quest.stage] || null;
}

function say(state, npc, lines, onDone) {
  state.dialogue = { name: npc.name, role: npc.role, color: npc.color, lines, idx: 0, onDone };
  sfx('talk');
}

function advance(state, stage, message) {
  state.quest.stage = stage;
  if (message) toast(state, message, 4);
  sfx('quest');
  spawnParticles(state, state.player.x, state.player.y - 30, {
    count: 22, colors: ['#ffd166', '#fff3c4', '#f2a541'], speed: 120, life: 0.9, size: 4,
  });
}

const FLAVOUR = {
  bram: ['Mind the sails, wanderer — she turns with the wind, not with me.',
         'Cart’s parked by the square if your legs give out. Wren won’t mind.'],
  sef:  ['Dates, silk, bottled starlight! …The starlight is mostly water.',
         'Crossed the desert yet? The oasis beacon keeps caravans honest.'],
  pip:  ['I raced the cart to the windmill once. Once.',
         'Coins glint all over the vale if you keep your eyes open!'],
  noor: ['Fresh ember-bread! Still warm from the oven stones.',
         'Mara’s been waiting on that lantern parcel all week.'],
  tomas: ['Boat’s moored at the pier. She’ll take you over lake and sea alike.',
          'Mind the river shallows — hulls scrape where the water pales.'],
  wren: ['Built that cart myself. Horse is called Biscuit. He answers to apples.',
         'F to climb aboard, F to hop off. Simple as pie.'],
  asha: ['The desert road is kind if you follow the beacons.',
         'Ruins to the north-west still hum on quiet nights.'],
};

function talkTo(state, npc) {
  const q = state.quest;
  if (npc.id === 'mara' && q.stage === 0) {
    say(state, npc, [
      'Ah, a wanderer with strong legs — exactly who I hoped for.',
      'Gullcry Lighthouse has gone dark, and Keeper Finn needs this lantern parcel before the festival.',
      'Take it south-west to the lighthouse. Borrow Wren’s cart by the square if you like — press F to drive.',
      'Follow the gold route, or press M for the full map. Off you go!',
    ], () => advance(state, 1, 'Quest updated: deliver the parcel to Keeper Finn.'));
  } else if (npc.id === 'finn' && q.stage === 1) {
    say(state, npc, [
      'The parcel! Bless Mara — but the lamp lens is cracked clean through.',
      'Only glowshards can mend it. Five of them sleep among the Sunken Ruins, far north past the windmill.',
      'It’s a long road: cart to the ruins, or sail the lake and walk. Bring me five shards, wanderer.',
    ], () => advance(state, 2, 'Quest updated: gather 5 glowshards at the Sunken Ruins.'));
  } else if (npc.id === 'finn' && q.stage === 3) {
    say(state, npc, [
      'Five shards, humming like struck bells. Watch this…',
      'There! Gullcry shines again. Now take this star chart east to Lyra at the observatory.',
      'She’ll want the beacons lit for the festival, mark my words.',
    ], () => advance(state, 4, 'Quest updated: carry the star chart to Astronomer Lyra.'));
  } else if (npc.id === 'lyra' && q.stage === 4) {
    say(state, npc, [
      'Finn’s chart — and Gullcry lit again, I see it from here!',
      'For the festival we light three signal beacons: windmill, harbor, and oasis market.',
      'Walk up to each beacon brazier and press E. Any order you like — the vale is yours to cross.',
    ], () => advance(state, 5, 'Quest updated: light the three signal beacons.'));
  } else if (npc.id === 'mara' && q.stage === 6) {
    say(state, npc, [
      'Lighthouse lit, beacons burning, and you home before the festival drums!',
      'The whole vale glows tonight because one wanderer crossed it. Thank you.',
    ], () => {
      state.quest.stage = 7;
      state.mode = 'win';
      sfx('win');
      for (let i = 0; i < 5; i++) {
        setTimeout(() => firework(state, state.player.x + (Math.random() - 0.5) * 700,
                                        state.player.y - 220 - Math.random() * 160), i * 260);
      }
    });
  } else if (npc.quest) {
    const lines = {
      mara: ['The gold route always knows the way, dear. M opens your map.'],
      finn: ['Ships steer by Gullcry. Keep her shining, eh?'],
      lyra: ['The stars approve of your errand. Probably.'],
    }[npc.id];
    say(state, npc, lines);
  } else {
    say(state, npc, FLAVOUR[npc.id] || ['Fine day in the vale!']);
  }
}

// E-key interaction: advance dialogue, talk, or light a beacon.
export function interact(state) {
  if (state.dialogue) {
    const d = state.dialogue;
    d.idx += 1;
    sfx('talk');
    if (d.idx >= d.lines.length) {
      state.dialogue = null;
      if (d.onDone) d.onDone();
    }
    return true;
  }
  const p = state.player;
  if (p.inVehicle) return false;

  let nearest = null, bestD = 82;
  for (const npc of state.npcs) {
    const d = Math.hypot(npc.x - p.x, npc.y - p.y);
    if (d < bestD) { nearest = npc; bestD = d; }
  }
  if (nearest) { talkTo(state, nearest); return true; }

  if (state.quest.stage === 5) {
    for (const b of BEACONS) {
      if (!state.quest.beacons.has(b.id) && Math.hypot(b.x - p.x, b.y - p.y) < 85) {
        state.quest.beacons.add(b.id);
        sfx('beacon');
        spawnParticles(state, b.x, b.y - 40, {
          count: 34, colors: ['#ffb703', '#fb8500', '#ffe8a3'], speed: 150, life: 1, size: 5,
        });
        if (state.quest.beacons.size >= 3) {
          advance(state, 6, 'All three beacons lit! Return to Elder Mara in Emberfall Town.');
        } else {
          toast(state, `${b.name} lit! (${state.quest.beacons.size}/3)`, 3.5);
          sfx('quest');
        }
        return true;
      }
    }
  }
  return false;
}

// Pickups checked every frame: sun coins always, glowshards in stage 2.
export function checkPickups(state) {
  const p = state.player;
  for (const coin of state.coins) {
    if (!coin.taken && Math.hypot(coin.x - p.x, coin.y - p.y) < 42) {
      coin.taken = true; p.coins += 1;
      sfx('coin');
      spawnParticles(state, coin.x, coin.y - 10, { count: 10, color: '#ffd166', speed: 80, life: 0.55, size: 3.5 });
      toast(state, `Sun coin collected (${p.coins}/${state.coins.length})`, 1.8);
    }
  }
  if (state.quest.stage === 2) {
    for (const shard of state.shards) {
      if (!shard.taken && Math.hypot(shard.x - p.x, shard.y - p.y) < 46) {
        shard.taken = true; state.quest.shards += 1;
        sfx('shard');
        spawnParticles(state, shard.x, shard.y - 14, {
          count: 20, colors: ['#9bf6ff', '#c77dff', '#ffffff'], speed: 110, life: 0.8, size: 4,
        });
        if (state.quest.shards >= 5) {
          advance(state, 3, 'All 5 glowshards gathered! Return to Keeper Finn.');
        } else {
          toast(state, `Glowshard ${state.quest.shards}/5 — the ruins hum softly.`, 2.6);
        }
      }
    }
  }
}

export function makeQuestState() {
  return { stage: 0, shards: 0, beacons: new Set() };
}

export function shardSpots() { return SHARD_SPOTS; }
export { LANDMARKS };
