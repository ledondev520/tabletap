import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOrderPoller } from './orderStatusPoller.js';

test('a failed order request is retried and a later success clears the error', async () => {
  const scheduled = [];
  const errors = [];
  const data = [];
  let attempt = 0;
  const poller = createOrderPoller({
    fetchOrder: async () => {
      attempt += 1;
      if (attempt === 1) throw new Error('offline');
      return { order: { status: 'preparing' } };
    },
    onData: (next) => {
      data.push(next);
      errors.length = 0;
    },
    onError: (error) => errors.push(error.message),
    schedule: (fn) => {
      scheduled.push(fn);
      return fn;
    },
    clearSchedule: () => {},
  });

  await poller.load();
  assert.deepEqual(errors, ['offline']);
  assert.equal(scheduled.length, 1);
  await scheduled[0]();
  assert.deepEqual(data, [{ order: { status: 'preparing' } }]);
  assert.deepEqual(errors, []);
  poller.stop();
});

test('the first load starts without a socket and final updates stop polling', async () => {
  const scheduled = [];
  const poller = createOrderPoller({
    fetchOrder: async () => ({ order: { status: 'preparing' } }),
    onData: () => {},
    onError: () => {},
    schedule: (fn) => {
      scheduled.push(fn);
      return fn;
    },
    clearSchedule: (fn) => {
      const index = scheduled.indexOf(fn);
      if (index >= 0) scheduled.splice(index, 1);
    },
  });

  await poller.load();
  assert.equal(scheduled.length, 1);
  poller.update({ status: 'served' });
  assert.equal(scheduled.length, 0);
  poller.stop();
});
