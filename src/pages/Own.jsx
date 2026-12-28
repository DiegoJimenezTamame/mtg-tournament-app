import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import LoadingOuphe from '@/components/mtg/LoadingOuphe';
import { t } from '@/lib/i18n';
import Page, { Big, Note } from '~/components/Page';
import { isLeague } from '~/lib/league';
import { adopt, getRecord } from '~/lib/store';

/** The second organizer's link. Its key leaves the address at once. */
export default function Own() {
  const { code, key } = useParams();
  const navigate = useNavigate();
  const [problem, setProblem] = useState('');
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let here = true;
    setProblem('');
    adopt(code.toUpperCase(), key).then((id) => { if (!here) return; if (id) navigate(`${isLeague(getRecord(id).state) ? '/league' : '/run'}/${id}`, { replace: true }); else setProblem(t('There is no tournament with this code.')); }, (e) => here && setProblem(e.offline ? t('No connection. Try again.') : t('This link is not right any more.')));
    return () => { here = false; };
  }, [code, key, navigate, tries]);
  return <Page title={t('Second organizer')} action={problem && <Big onClick={() => setTries(tries + 1)}>{t('Try again')}</Big>}>{problem ? <Note className="pt-6 text-center">{problem}</Note> : <LoadingOuphe />}</Page>;
}
