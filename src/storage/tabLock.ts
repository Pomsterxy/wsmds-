/** Sorgt dafür, dass nur ein Tab eine Partie steuert. Nutzt die Web Locks API. */
const NAME = 'finale-partie';
export class TabLock {
  private release: (() => void) | null = null;
  constructor(private onLost: () => void) {}
  get held() { return this.release !== null; }

  async acquire(takeOver = false): Promise<boolean> {
    if (this.release) return true;
    if (!navigator.locks) return true; // Ohne API schützt weiterhin die Versionsprüfung beim Speichern.
    return new Promise<boolean>((resolve) => {
      let mine = false;
      navigator.locks.request(NAME, takeOver ? { steal: true } : { ifAvailable: true }, (lock) => {
        if (!lock) { resolve(false); return undefined; }
        return new Promise<void>((done) => { mine = true; this.release = done; resolve(true); });
      }).catch(() => {
        // Ein anderer Tab hat die Sperre übernommen.
        if (mine && this.release) { this.release = null; this.onLost(); } else resolve(false);
      });
    });
  }
  drop() { const r = this.release; this.release = null; r?.(); }
}
