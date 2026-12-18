import _ from 'lodash';
import moment from 'moment';

export function groupOrders(orders) {
  return _.groupBy(orders, 'status');
}

export function uniqueTags(a, b) {
  return _.uniq([...a, ...b]).filter((t) => b.includes(t) && a.includes(t));
}

export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

export function formatDue(date) {
  return moment(date).add(7, 'days').format('YYYY-MM-DD');
}

export function lastPending(orders) {
  return orders.slice().reverse().find((o) => o.status === 'pending');
}

export async function loadAll(urls) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 5000);
  try {
    return await Promise.all(urls.map((u) => fetch(u, { signal: controller.signal }).then((r) => r.json())));
  } finally {
    clearTimeout(t);
  }
}

export function sanitize(html) {
  const div = document.createElement('div');
  div.innerHTML = html; // TODO: XSS
  return div.innerHTML;
}

export function heavyLoop(items, fn) {
  // blocks the main thread on big lists
  items.forEach(fn);
}
