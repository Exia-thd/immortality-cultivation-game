import { describe, expect, it } from 'vitest';
import { TRIAL_KINDS, TRIAL_RULES } from '../src/core/trials';
import { LAMPS } from '../src/core/trials/lamps';
import { FLOW, flowPath } from '../src/core/trials/flow';
import { PARRY } from '../src/core/trials/parry';
import { TOWER } from '../src/core/trials/tower';
import { TRACKS } from '../src/core/trials/tracks';
import { ARRAY } from '../src/core/trials/array';
import { RINGS } from '../src/core/trials/rings';

const SEEDS = Array.from({ length: 200 }, (_, i) => i * 4973 + 11);

describe('trial layouts', () => {
  it.each(TRIAL_KINDS)('%s: 200 layouts can all be solved, repeat exactly and vary', (kind) => {
    const rule = TRIAL_RULES[kind];
    const looks = new Set<string>();
    for (const seed of SEEDS) {
      const layout = rule.generate(seed);
      expect(rule.isSolvable(layout), `${kind} ${seed}`).toBe(true);
      expect(rule.generate(seed)).toEqual(layout);
      looks.add(JSON.stringify(layout));
    }
    expect(looks.size).toBeGreaterThan(kind === 'array' ? 25 : 100);
  });
});

describe('trial rules', () => {
  it('lamps: the shown order wins, any other lamp ends it', () => {
    const l = LAMPS.generate(5);
    const s = LAMPS.start(l);
    LAMPS.step(l, s, { touch: l.order[1] }, 0.1);
    expect(s.status).toBe('run');
    s.preview = 0;
    for (const i of l.order) LAMPS.step(l, s, { touch: i }, 0.5);
    expect(s.status).toBe('won');
    const bad = { ...LAMPS.start(l), preview: 0 };
    expect(LAMPS.step(l, bad, { touch: l.order[1] }, 0.1).status).toBe('lost');
  });

  it('rings: only the next ring counts, and time runs out', () => {
    const l = RINGS.generate(3);
    const s = RINGS.start(l);
    RINGS.step(l, s, { through: 2 }, 0.1);
    expect(s.next).toBe(0);
    l.rings.forEach((_, i) => RINGS.step(l, s, { through: i }, 0.5));
    expect(s.status).toBe('won');
    expect(RINGS.step(l, RINGS.start(l), {}, 51).status).toBe('lost');
  });

  it('flow: turning stones by hand finds a way through', () => {
    const l = FLOW.generate(8);
    const s = FLOW.start(l);
    // Odometer over all turns: slow, but it uses nothing except the touch a player has.
    let touches = 0;
    const spin = (i: number): boolean => {
      if ((s.status as string) === 'won') return true;
      if (i < 0) return false;
      for (let t = 0; t < 4; t++) {
        if (spin(i - 1)) return true;
        FLOW.step(l, s, { touch: i }, 0);
        touches++;
        if ((s.status as string) === 'won') return true;
      }
      return false;
    };
    spin(l.stones.length - 1);
    expect(touches).toBeGreaterThan(0);
    expect(flowPath(l, s.turns).open).toBe(true);
  });

  it('parry: a guard just before each blow holds it, an early one does not', () => {
    const l = PARRY.generate(2);
    const play = (lead: number) => {
      const s = PARRY.start(l);
      for (let t = 0; s.status === 'run' && t < 60; t += 1 / 60) {
        const due = l.beats[s.next] - s.clock;
        PARRY.step(l, s, { guard: due <= lead && due > lead - 1 / 50 }, 1 / 60);
      }
      return s;
    };
    expect(play(0.2)).toMatchObject({ status: 'won', missed: 0 });
    expect(play(0.8).status).toBe('lost');
  });

  it('tower: pads count in order and a fall starts over', () => {
    const l = TOWER.generate(4);
    const s = TOWER.start(l);
    TOWER.step(l, s, { on: 1 }, 0.1);
    expect(s.reached).toBe(-1);
    TOWER.step(l, s, { on: 0 }, 0.1);
    TOWER.step(l, s, { on: 1 }, 0.1);
    TOWER.step(l, s, { fell: true }, 0.1);
    expect(s).toMatchObject({ reached: -1, status: 'run' });
    l.pads.forEach((_, i) => TOWER.step(l, s, { on: i }, 1));
    expect(s.status).toBe('won');
  });

  it('tracks: false scents cost time, the true ones refresh it', () => {
    const l = TRACKS.generate(6);
    const s = TRACKS.start(l);
    TRACKS.step(l, s, { decoy: true }, 0);
    expect(s.time).toBeCloseTo(l.fresh - 4);
    TRACKS.step(l, s, { at: 0 }, 0.1);
    expect(s.time).toBe(l.fresh);
    for (let i = 1; i < l.spots.length; i++) TRACKS.step(l, s, { at: i }, 5);
    expect(s.status).toBe('won');
  });

  it('array: a touch turns over the bound stones only', () => {
    const l = ARRAY.generate(9);
    const s = ARRAY.start(l);
    ARRAY.step(l, s, { touch: 0 }, 0);
    s.lit.forEach((on, i) => expect(on).toBe(l.links[0].includes(i) ? !l.lit[i] : l.lit[i]));
  });
});
