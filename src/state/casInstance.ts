import { CasClient } from '../cas/client';
import { useStore } from './store';

let client: CasClient | null = null;

/** The app-wide CAS client: created on first use; its status feeds the store (UI indicator). */
export function getCas(): CasClient {
  client ??= new CasClient({ onStatus: (s, d) => useStore.getState().setCas(s, d) });
  return client;
}
