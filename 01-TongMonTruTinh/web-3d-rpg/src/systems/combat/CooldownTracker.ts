/** Every player-side combat timer in one place. All values count down to zero, in seconds. */
export class CooldownTracker {
  basic = 0;
  vertical = 0;
  plungeLightning = 0;
  skills: [number, number, number] = [0, 0, 0];
  ult = 0;
  charge = 0;
  extraSkill = 0;
  partySwap = 0;
  dash = 0;
  invuln = 0;
  dodgeWindow = 0;
  perfectDodge = 0;
  /** Remaining parry window; `parry` is the cooldown that follows it. */
  parryWindow = 0;
  parry = 0;

  /**
   * `dt` is real frame time, `simDt` is slowed by hit-stop and slow motion. Reaction windows use real time so
   * slow motion never stretches them.
   */
  tick(dt: number, simDt: number): void {
    const down = (v: number, step: number) => Math.max(0, v - step);
    this.basic = down(this.basic, simDt);
    this.vertical = down(this.vertical, simDt);
    this.plungeLightning = down(this.plungeLightning, simDt);
    this.dash = down(this.dash, simDt);
    this.dodgeWindow = down(this.dodgeWindow, dt);
    this.perfectDodge = down(this.perfectDodge, dt);
    this.parryWindow = down(this.parryWindow, dt);
    this.parry = down(this.parry, simDt);
    this.partySwap = down(this.partySwap, dt);
    this.charge = down(this.charge, simDt);
    this.invuln = down(this.invuln, simDt);
    for (let i = 0; i < 3; i++) this.skills[i] = down(this.skills[i], simDt);
    this.ult = down(this.ult, simDt);
    this.extraSkill = down(this.extraSkill, simDt);
  }

  /** Ability cooldowns only; used when a different hero, save or playthrough takes over. */
  resetAbilities(): void {
    this.skills = [0, 0, 0];
    this.ult = 0;
    this.charge = 0;
    this.extraSkill = 0;
  }
}
