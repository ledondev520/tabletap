export const POLL_MS = 30000;

const FINAL_STATUSES = new Set(['served', 'cancelled']);

export const isFinal = (status) => FINAL_STATUSES.has(status);

export function createOrderPoller({ fetchOrder, onData, onError, interval = POLL_MS, schedule = setTimeout, clearSchedule = clearTimeout }) {
  let timer;
  let stopped = false;
  let lastStatus;

  const scheduleNext = () => {
    if (!stopped && !isFinal(lastStatus)) timer = schedule(load, interval);
  };

  async function load() {
    if (stopped) return;
    if (timer) clearSchedule(timer);
    try {
      const data = await fetchOrder();
      if (stopped) return;
      lastStatus = data.order?.status;
      onData(data);
      scheduleNext();
    } catch (error) {
      if (stopped) return;
      onError(error);
      if (!isFinal(lastStatus)) timer = schedule(load, interval);
    }
  }

  return {
    load,
    update(order) {
      lastStatus = order?.status;
      if (isFinal(lastStatus) && timer) {
        clearSchedule(timer);
        timer = undefined;
      }
    },
    stop() {
      stopped = true;
      if (timer) clearSchedule(timer);
      timer = undefined;
    },
  };
}
