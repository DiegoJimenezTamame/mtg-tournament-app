import '~/lib/old';
import { ready } from '~/lib/i18n';

ready.then(() => import('~/start'));   // the texts first: some are used while the files load
