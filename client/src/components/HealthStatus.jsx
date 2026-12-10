import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { getErrorMessage } from '../services/api';
import { Button, Card } from './ui';

function Dot({ ok }) {
  return <span className={`inline-block h-2.5 w-2.5 rounded-full ${ok ? 'bg-green-500' : 'bg-red-500'}`} />;
}

// Step 0 "done when" check: the frontend reaches GET /api/health.
export default function HealthStatus() {
  const { t } = useTranslation();
  const [state, setState] = useState({ loading: true, data: null, error: null });

  const check = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    try {
      const { data } = await api.get('/health');
      setState({ loading: false, data, error: null });
    } catch (err) {
      setState({ loading: false, data: null, error: getErrorMessage(err) });
    }
  }, []);

  useEffect(() => { check(); }, [check]);

  const { loading, data, error } = state;

  return (
    <Card
      title={t('health.title')}
      actions={<Button size="sm" variant="secondary" loading={loading} onClick={check}>{t('health.check')}</Button>}
    >
      {error ? (
        <p className="flex items-center gap-2 text-sm text-red-600"><Dot ok={false} />{t('health.unreachable')}: {error}</p>
      ) : data ? (
        <ul className="space-y-2 text-sm">
          <li className="flex items-center gap-2"><Dot ok={data.status === 'ok'} />{t('health.api')}: {data.status} ({data.env})</li>
          <li className="flex items-center gap-2"><Dot ok={data.db === 'connected'} />{t('health.database')}: {data.db}</li>
        </ul>
      ) : null}
    </Card>
  );
}
