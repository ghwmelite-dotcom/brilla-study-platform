export const DATA_SAVER_KEY = 'brilla:library-lite';

type DataConnection = EventTarget & { saveData?: boolean };

function connection() {
  return typeof navigator === 'undefined' ? undefined
    : (navigator as Navigator & { connection?: DataConnection }).connection;
}

export function browserRequestsDataSaver(): boolean {
  return connection()?.saveData === true;
}

export function subscribeToDataSaverChange(notify: () => void) {
  const network = connection();
  network?.addEventListener?.('change', notify);
  return () => network?.removeEventListener?.('change', notify);
}

export function dataSaverPreference(): boolean {
  try {
    return localStorage.getItem(DATA_SAVER_KEY) === '1';
  } catch {
    return false;
  }
}

export function isDataSaverEnabled(): boolean {
  return browserRequestsDataSaver() || dataSaverPreference();
}
