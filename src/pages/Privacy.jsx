import React from 'react';
import { t } from '@/lib/i18n';
import Page from '~/components/Page';

const PARTS = [
  [t('Without an account'), t('Your tournaments stay on this phone. What people need to follow them goes to the server: names, decks, results and decklists. It is deleted after 120 days without changes, or when the organizer deletes the tournament.')],
  [t('With an account'), t('The server also keeps your name, the picture you chose, your email address, a scrambled form of your password, which tournaments are yours, and what you played. It is the same account as in Ouphe Collector, in a database at Supabase in Paris. The maker of the app runs that database and can technically see what is in it, but not your password.')],
  [t('What you played'), t('Your history keeps your places, results and decklists until you remove them. The names of the people you played are not in it.')],
  [t('Your picture'), t('The picture of your profile is shown next to your name in the tournaments and leagues you play in or organize. Uploaded pictures are kept on our server until you remove them or delete your account. An organizer can hide a picture.')],
  [t('Statistics of a league'), t('Only if you agree when you join: your name in the league, results, decks and decklists are used for its best players, decks, cards and records. The organizer chooses whether everybody or only organizers see them. You can take it back at any time on the page of the league, and then they are removed. Without your yes, only your name, results and points stand in the table.')],
  [t('Against break-ins'), t('The login system keeps a log of logins with the time and internet address, to notice and stop break-ins.')],
  [t('Your location'), t('Your location never reaches our server: only OpenStreetMap and Wizards\' locator are asked about the area.')],
  [t('Other services'), t('Card data comes from Scryfall, and the web page is kept at GitHub. New passwords are checked for leaks at Have I Been Pwned, without sending the password. Codes for your account come by email. Like any website, these services see your internet address and what was asked for. Google\'s parts for translating and for reading QR codes send Google technical usage data.')],
  [t('No ads, no tracking'), t('The app shows no ads, sells nothing about you and does not follow what you do.')],
  [t('Your data is yours'), t('Delete your account at any time in your profile. Everything in it goes at once, here and in Ouphe Collector, and can\'t be brought back.')],
];

export default function Privacy() {
  return (
    <Page title={t('Privacy')} back="/settings" move="scroll">
      {PARTS.map(([title, text]) => <section key={title} className="mt-5 first:mt-1"><h2 className="font-semibold">{title}</h2><p className="mt-1.5 text-sm leading-6 text-muted-foreground">{text}</p></section>)}
      <a href="https://github.com/DiegoJimenezTamame/mtg-tournament-app/issues" target="_blank" rel="noreferrer" className="mt-6 h-11 flex items-center text-sm text-action">{t('Questions? Write to us on GitHub')}</a>
      {/* The wording Wizards asks for in its Fan Content Policy, so it isn't translated. */}
      <p lang="en" className="mt-6 pt-5 border-t border-border text-xs leading-5 text-muted-foreground">Ouphe Tournaments is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.</p>
    </Page>
  );
}
