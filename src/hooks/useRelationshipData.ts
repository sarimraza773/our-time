import { useCallback, useEffect, useRef, useState } from 'react';

export function useRelationshipData<T>(load: () => Promise<T>, renewOnFocus = false) {
  const [state, setState] = useState<{ data?: T; loading: boolean; error: string }>({ loading: true, error: '' });
  const request = useRef(0);
  const refresh = useCallback(async () => {
    const generation = ++request.current;
    setState({ loading: true, error: '' });
    try {
      const data = await load();
      if (generation === request.current) setState({ data, loading: false, error: '' });
    } catch (error) {
      if (generation === request.current) setState({ loading: false, error: error instanceof Error ? error.message : 'Please try again.' });
    }
  }, [load]);
  useEffect(() => {
    void refresh();
    if (renewOnFocus) window.addEventListener('focus', refresh);
    return () => {
      request.current++;
      if (renewOnFocus) window.removeEventListener('focus', refresh);
    };
  }, [refresh, renewOnFocus]);
  return { ...state, refresh };
}

export function useRelationshipAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  async function run(action: () => Promise<void>) {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    setError('');
    try { await action(); return true; }
    catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Please try again.');
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run, clearError: () => setError('') };
}

