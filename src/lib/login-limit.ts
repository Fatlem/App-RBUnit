/** Kunci sementara setelah beberapa kali gagal login (disimpan di tabel app_settings). */
import { getSetting, setSetting } from "@/lib/db";

export const MAX_FAILURES = 5;
export const LOCK_MINUTES = 15;

type State = { count: number; since: number };

async function read(ip: string): Promise<State> {
  const raw = await getSetting(`login_fail:${ip}`);
  if (raw) {
    try {
      const state = JSON.parse(raw) as State;
      if (Date.now() - state.since < LOCK_MINUTES * 60_000) return state;
    } catch {
      // data rusak: mulai dari nol
    }
  }
  return { count: 0, since: Date.now() };
}

export async function isLocked(ip: string) {
  return (await read(ip)).count >= MAX_FAILURES;
}

export async function recordFailure(ip: string) {
  const state = await read(ip);
  await setSetting(`login_fail:${ip}`, JSON.stringify({ ...state, count: state.count + 1 }));
}

export async function clearFailures(ip: string) {
  if ((await read(ip)).count) {
    await setSetting(`login_fail:${ip}`, JSON.stringify({ count: 0, since: Date.now() }));
  }
}
