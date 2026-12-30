const asItIs = (list) => list;

// A list on screen as it will be, while the changes to it are still on their way to the backend.
//
// It holds the list as the backend last CONFIRMED it, and a queue of changes that are not confirmed yet; what is shown
// is the one with the others made on top. They are sent one at a time, in order. One that fails is simply dropped from
// the queue, so exactly that change disappears from view and later ones still stand; then the whole list is read again,
// in case it changed elsewhere.
//
// A change is
//   apply(list)              what it does to the list on screen
//   send(confirmed)          the call to the backend
//   commit(confirmed, reply) the confirmed list with the reply in it
//   isLatestOnly             of several of its kind still waiting, only the last is worth sending (an order of the list)
//
//   status   'loading' until the list was read once, then 'ready'; 'error' when that first read failed
export class OptimisticList {
  #read;
  #confirmed = [];
  #status = 'loading';
  #queue = []; // { change, waiters, isSent }
  #isSending = false;
  #listeners = new Set();
  #snapshot = { items: [], status: 'loading' };

  //   read(confirmed)   asks for the whole list, given what is known of it
  constructor(read) {
    this.#read = read;
  }

  // Bound, to be handed to useSyncExternalStore as they are.
  getSnapshot = () => this.#snapshot;
  subscribe = (listener) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  get isBusy() {
    return this.#queue.length > 0;
  }

  get isReading() {
    return this.#queue.some(({ change }) => change.isRead);
  }

  // Reads the whole list again. It waits for its turn behind the changes, so it never overwrites one.
  reload() {
    return this.run({ isRead: true, apply: asItIs, send: this.#read, commit: (_, list) => list });
  }

  // Makes the change on screen at once. Answers the backend's reply when it is confirmed; rejects when it fails.
  run(change) {
    return new Promise((resolve, reject) => {
      const last = this.#queue.at(-1);
      if (change.isLatestOnly && last?.change.isLatestOnly && !last.isSent) {
        last.change = change;
        last.waiters.push({ resolve, reject });
      } else {
        this.#queue.push({ change, waiters: [{ resolve, reject }], isSent: false });
      }
      this.#publish();
      this.#sendAll();
    });
  }

  #publish() {
    const items = this.#queue.reduce((list, { change }) => change.apply(list), this.#confirmed);
    this.#snapshot = { items, status: this.#status };
    this.#listeners.forEach((listener) => listener());
  }

  async #sendAll() {
    if (this.#isSending) return;
    this.#isSending = true;
    let hasLost = false;
    while (this.#queue.length) {
      const [entry] = this.#queue;
      entry.isSent = true;
      const isConfirmed = await this.#send(entry);
      hasLost ||= !isConfirmed && !entry.change.isRead;
    }
    this.#isSending = false;
    if (hasLost) this.reload().catch(() => {});
  }

  // Answers whether it was confirmed.
  async #send({ change, waiters }) {
    try {
      const reply = await change.send(this.#confirmed);
      this.#confirmed = change.commit(this.#confirmed, reply);
      if (change.isRead) this.#status = 'ready';
      waiters.forEach(({ resolve }) => resolve(reply));
      return true;
    } catch (error) {
      if (change.isRead && this.#status === 'loading') this.#status = 'error';
      waiters.forEach(({ reject }) => reject(error));
      return false;
    } finally {
      this.#queue.shift();
      this.#publish();
    }
  }
}
