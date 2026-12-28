import React from 'react';
import ReactDOM from 'react-dom/client';
import '@/index.css';
import '~/app.css';
import '@/lib/look';
import App from '~/App';
import { startLeagueNews } from '~/lib/leagueNews';
import { startLeagues } from '~/lib/leagues';
import { startWatching } from '~/lib/watch';

startWatching();
startLeagues();
startLeagueNews();
ReactDOM.createRoot(document.getElementById('root')).render(<App />);
