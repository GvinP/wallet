export type SensitiveAction = 'revealPhrase' | 'deleteWallet';

/** A PIN check unlocks one sensitive screen once, for a short time. */
const GRANT_TTL_MS = 30_000;

/**
 * A consumed grant still answers `true` for this long. React may throw away a first render
 * and run `useState` initializers again (on web this happens while a route's code loads),
 * which would otherwise burn the grant and bounce the user back. Short enough that it can't
 * be used to reopen the screen later.
 */
const REMOUNT_WINDOW_MS = 2_000;

/**
 * One-time, short-lived permissions issued right after a successful PIN check.
 * Screens that expose or destroy secrets consume a grant on mount, so they can't be reached
 * by navigation alone (deep link `amethyst://recovery-phrase`, back stack, etc.).
 * In-memory only.
 */
export class SensitiveGrants {
  private readonly issued = new Map<SensitiveAction, number>();
  private readonly claimed = new Map<SensitiveAction, number>();

  constructor(private readonly now: () => number = () => Date.now()) {}

  grant(action: SensitiveAction) {
    this.issued.set(action, this.now());
  }

  /** true once per grant (plus re-renders within REMOUNT_WINDOW_MS), and only within the TTL. */
  consume(action: SensitiveAction): boolean {
    const now = this.now();
    const claimedAt = this.claimed.get(action);
    if (claimedAt !== undefined && now - claimedAt <= REMOUNT_WINDOW_MS) return true;
    this.claimed.delete(action);

    const at = this.issued.get(action);
    this.issued.delete(action);
    const ok = at !== undefined && now - at <= GRANT_TTL_MS;
    if (ok) this.claimed.set(action, now);
    return ok;
  }

  clear() {
    this.issued.clear();
    this.claimed.clear();
  }
}
