/** The value of a lookup that was sent and has no answer yet. */
export const PENDING = null;

/**
 * The keys already requested from the tracker, for data the panel requests in batches, such as teams, projects and
 * labels. The panel requests each key once, on its own account. When a request fails, `once` forgets its keys, so the
 * panel requests them again when it next needs them.
 */
export class AskedKeys {
  /** @private @type {Set<string>} */
  keys = new Set();

  /**
   * Runs `fetch` on the keys not asked for yet and returns its promise, or undefined when every key was asked for. When
   * the fetch fails, `once` forgets its keys and rethrows the error.
   * @template T
   * @param {string[]} keys
   * @param {(fresh: string[]) => Promise<T>} fetch
   * @return {Promise<T> | undefined}
   */
  once(keys, fetch) {
    const fresh = [...new Set(keys)].filter((key) => !this.keys.has(key));
    if (!fresh.length) return undefined;
    fresh.forEach((key) => this.keys.add(key));
    return fetch(fresh).catch((error) => {
      fresh.forEach((key) => this.keys.delete(key));
      throw error;
    });
  }
}

/**
 * The answers to the lookups by id that the panel sends the tracker on its own account. The panel asks for an id once,
 * or again when its answer is older than `since`. While a lookup has no answer yet, `get` returns the last answer, or
 * PENDING when there was none. When a lookup fails, `ask` forgets it, so the panel asks again when it next needs the
 * answer.
 * @template T
 */
export class Lookups {
  /** @private @type {Map<string, { value: T | typeof PENDING, at: number }>} */
  entries = new Map();

  /** @param {string} id */
  get(id) {
    return this.entries.get(id)?.value;
  }

  /** @param {string} id */
  forget(id) {
    this.entries.delete(id);
  }

  /** @return {IterableIterator<[string, T | typeof PENDING]>} */
  *answers() {
    for (const [id, { value }] of this.entries) {
      yield [id, value];
    }
  }

  /**
   * Runs `fetch` and returns a promise that settles once the answer is stored, or returns undefined when the answer is
   * recent enough. When the fetch fails, `ask` forgets the id and rethrows the error.
   * @param {string} id
   * @param {() => Promise<T>} fetch
   * @param {number} [since]
   * @return {Promise<void> | undefined}
   */
  ask(id, fetch, since = 0) {
    const known = this.entries.get(id);
    if (known && known.at >= since) return undefined;
    const at = Date.now();
    this.entries.set(id, { value: known?.value ?? PENDING, at });
    return fetch()
      .then((value) => { this.entries.set(id, { value, at }); }, (error) => {
        this.entries.delete(id);
        throw error;
      });
  }
}
