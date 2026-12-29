import React, { lazy, Suspense, useEffect, useRef } from 'react';
import { App as Phone } from '@capacitor/app';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Toaster } from '@/components/ui/toaster';
import { Primary } from '@/components/mtg/BottomSheet';
import LoadingOuphe from '@/components/mtg/LoadingOuphe';
import OuphePicture from '@/components/mtg/OuphePicture';
import { onPhone } from '@/lib/device';
import { still } from '@/lib/mascot';
import { t } from '@/lib/i18n';
import { topUp } from '@/lib/translate';
import { FilesFromOutside } from '~/components/Files';
import CollectorTable from '@/pages/Table';
import { MyDecklist, TheirDecklist } from '~/pages/Decklist';
import Opening from '~/opening/Opening';
import Home, { Shops } from '~/pages/Home';
import League, { OwnLeague } from '~/pages/League';
import LeagueForm from '~/pages/LeagueForm';
import New from '~/pages/New';
import Own from '~/pages/Own';
import Play from '~/pages/Play';
import Played from '~/pages/Played';
import Poster, { SharedPoster } from '~/pages/Poster';
import Privacy from '~/pages/Privacy';
import Profile from '~/pages/Profile';
import Results from '~/pages/Results';
import Run from '~/pages/Run';
import Screen, { AskCode } from '~/pages/Screen';
import Settings from '~/pages/Settings';
import { CardPicture, Life, Rules } from '~/pages/Tools';

const Account = lazy(() => import('~/pages/Account'));   // with the login itself, which few need

/** Android's back button: first an open panel, then the page before, then out of the app. */
function BackButton() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const path = useRef(pathname);
  path.current = pathname;
  useEffect(() => {
    if (!onPhone) return undefined;
    const handle = Phone.addListener('backButton', ({ canGoBack }) => {
      if (document.querySelector('[role=dialog][data-state=open]')) {
        (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      } else if (path.current === '/') Phone.minimizeApp();
      else if (canGoBack) navigate(-1);
      else navigate('/', { replace: true });
    });
    return () => { handle.then((h) => h.remove()); };
  }, [navigate]);
  return null;
}

/** What the QR code holds: /#/CODE. */
function Short() {
  const { code } = useParams();
  return <Navigate to={/^[a-z2-9]{6}$/i.test(code) ? `/p/${code.toUpperCase()}` : '/'} replace />;
}

/** Instead of an empty screen when a page breaks. The tournaments are saved already. */
class Trouble extends React.Component {
  constructor(props) { super(props); this.state = { broken: false }; }

  static getDerivedStateFromError() { return { broken: true }; }

  componentDidCatch(error) { console.error(error); }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div role="alert" className="page flex flex-col items-center justify-center gap-3 px-8 text-center">
        <OuphePicture className="w-32" />
        <h1 className="title">{t('The app tripped')}</h1>
        <p className="text-sm text-muted-foreground max-w-sm">{t('Your tournaments are safe. Start again.')}</p>
        <Primary className="w-full max-w-xs mt-3" onClick={() => { window.location.hash = '#/'; window.location.reload(); }}>{t('Start again')}</Primary>
      </div>
    );
  }
}

const calm = () => { document.documentElement.dataset.still = still(); };
calm();
window.addEventListener('ouphe:settings', calm);

setTimeout(() => topUp().catch(() => {}), 5000);   // a language made on this phone gets the texts of a new version

export default function App() {
  return (
    <Trouble>
      <HashRouter>
        <BackButton />
        <FilesFromOutside />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/stores" element={<Shops />} />
          <Route path="/played" element={<Played />} />
          <Route path="/account" element={<Suspense fallback={<LoadingOuphe />}><Account /></Suspense>} />
          <Route path="/register" element={<Suspense fallback={<LoadingOuphe />}><Account /></Suspense>} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/rules" element={<Rules />} />
          <Route path="/card/:id" element={<CardPicture />} />
          <Route path="/play" element={<Life />} />
          <Route path="/play/table" element={<CollectorTable />} />
          <Route path="/results" element={<Results />} />
          <Route path="/league" element={<LeagueForm />} />
          <Route path="/league/:id" element={<OwnLeague />} />
          <Route path="/league/:id/poster" element={<Poster />} />
          <Route path="/l/:code" element={<League />} />
          <Route path="/l/:code/poster" element={<SharedPoster />} />
          <Route path="/new" element={<New />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/run/:id" element={<Run />} />
          <Route path="/run/:id/deck/:player" element={<TheirDecklist />} />
          <Route path="/p/:code/deck" element={<MyDecklist />} />
          <Route path="/p/:code" element={<Play />} />
          <Route path="/screen" element={<AskCode />} />
          <Route path="/screen/:code" element={<Screen />} />
          <Route path="/own/:code/:key" element={<Own />} />
          <Route path="/:code" element={<Short />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
      <Toaster />
      <Opening words={['Ouphe', 'Tournaments']} />
    </Trouble>
  );
}
