// Small refresh coordinator: at most one inbox fetch at a time.
// Events that arrive mid-fetch coalesce into one trailing fetch, so no event
// is lost, and the foreground polling timer never stacks overlapping reads.
export function createInboxRefreshGate(
  run: (manual: boolean) => Promise<void>,
  eligible: () => boolean,
) {
  let stopped = false;
  let pending = false;
  let pendingManual = false;
  let running: Promise<void> | null = null;

  async function drain() {
    try {
      while (!stopped && pending && eligible()) {
        const manual = pendingManual;
        pending = false;
        pendingManual = false;
        await run(manual);
      }
    } finally {
      pending = false;
      pendingManual = false;
      running = null;
    }
  }

  function refresh(manual = false): Promise<void> {
    if (stopped || !eligible()) return Promise.resolve();
    pending = true;
    pendingManual ||= manual;
    if (!running) running = Promise.resolve().then(drain);
    return running;
  }

  return {
    refresh,
    stop() {
      stopped = true;
      pending = false;
      pendingManual = false;
    },
  };
}
