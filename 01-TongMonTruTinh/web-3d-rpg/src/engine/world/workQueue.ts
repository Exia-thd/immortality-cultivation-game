/** Runs long jobs in small slices, a few milliseconds per frame, so streaming never stalls the game. */
export class WorkQueue {
  private readonly jobs: Array<{ steps: Iterator<void>; cancelled: () => boolean }> = [];

  get size(): number {
    return this.jobs.length;
  }

  /** `steps` yields wherever the job may pause. */
  add(steps: Iterator<void>, cancelled: () => boolean = () => false): void {
    this.jobs.push({ steps, cancelled });
  }

  run(budgetMs: number): void {
    const until = performance.now() + budgetMs;
    while (this.jobs.length > 0) {
      const job = this.jobs[0];
      if (job.cancelled() || job.steps.next().done) this.jobs.shift();
      if (performance.now() >= until) return;
    }
  }

  /** Finishes everything now; only behind a loading screen. */
  drain(): void {
    this.run(Infinity);
  }

  clear(): void {
    this.jobs.length = 0;
  }
}
