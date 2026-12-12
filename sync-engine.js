/* Version-checked sync; storage and transport are injected for deterministic tests. */
(function (root) {
  class BookWordsSync {
    static equal(a, b) {
      const canonical = value => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object'
        ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
      // Preview URLs can be regenerated and are local to an unfinished word.
      const content = snapshot => JSON.stringify(canonical([snapshot.state, snapshot.dailyGoal, snapshot.streak]));
      return content(a) === content(b);
    }
    constructor(options) { Object.assign(this, options); this.running = false; this.conflict = null; }
    async run(choice) {
      if (this.running || (this.conflict && !choice)) return false;
      this.running = true;
      this.status('syncing');
      try {
        const queued = this.queue();
        const local = JSON.parse(JSON.stringify(this.snapshot(queued)));
        const base = this.revision();
        const remote = await this.rpc(null, null);
        if (choice && this.conflict && this.conflict.revision !== remote.revision) {
          this.conflict = remote; this.status('conflict'); return false;
        }
        if (this.queue() !== queued || base !== this.revision()) {
          this.status(this.conflict ? 'conflict' : 'pending');
          return false;
        }
        const same = BookWordsSync.equal(local, remote.data);
        if (!choice && queued && base !== remote.revision && !same) {
          this.conflict = remote;
          this.status('conflict');
          return false;
        }
        if (!same && (choice === 'local' || (choice !== 'cloud' && queued))) {
          if (choice) this.backup(remote.data, 'cloud');
          const saved = await this.rpc(remote.revision, local);
          if (!saved.accepted && !BookWordsSync.equal(local, saved.data)) {
            this.conflict = saved;
            this.status('conflict');
            return false;
          }
          this.setRevision(saved.revision);
          this.clearQueue(queued);
        } else {
          if (!same) {
            // The user can start typing or open a lesson while the request is in flight.
            if (!choice && this.canApply && !this.canApply()) {
              this.status('deferred');
              return false;
            }
            this.backup(local, 'local');
            this.apply(remote.data);
          }
          this.setRevision(remote.revision);
          this.clearQueue(queued);
        }
        this.conflict = null;
        this.status(this.queue() ? 'pending' : 'synced');
        return true;
      } catch (error) {
        // A failed resolution still needs the two choices, even after reconnect.
        this.status(this.conflict ? 'conflict' : 'offline', error);
        return false;
      }
      finally { this.running = false; this.idle?.(); }
    }
  }
  if (typeof module !== 'undefined') module.exports = BookWordsSync;
  else root.BookWordsSync = BookWordsSync;
})(typeof window === 'undefined' ? globalThis : window);
