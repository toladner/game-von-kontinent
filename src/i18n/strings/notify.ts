import type { Catalog } from '../t'

/**
 * What the app says when nobody is looking at it.
 *
 * These are the only phrases in the game composed on a server and read on a
 * telephone, so the language has to travel with the subscription rather than
 * being decided where the sentence is built — see `armPush`. At a table with
 * a German and an English player, one push is composed twice.
 */
export const NOTIFY = {
  'notify.arrived.title': { de: 'Schiff eingelaufen', en: 'Ship in port' },
  'notify.arrived.body': {
    de: 'Ihr Schiff liegt in {port}. Es wartet auf Order.',
    en: 'Your ship is lying at {port}, awaiting orders.',
  },
  'notify.arrived.somewhere': { de: 'Ihrem Ziel', en: 'her destination' },
  'notify.seasonOver.title': { de: 'Saison beendet', en: 'The season has closed' },
  'notify.seasonOver.body': {
    de: 'Die Schlußabrechnung liegt vor.',
    en: 'The final reckoning is ready.',
  },
  'notify.something': {
    de: 'Es gibt Neues von Ihrer Partie.',
    en: 'There is news from your table.',
  },
  'notify.test.body': {
    de: 'Probemeldung — so meldet sich Ihr Schiff.',
    en: 'A test notice — this is how your ship reports in.',
  },

  // --- The card that asks for permission ------------------------------------
  'notify.on': { de: 'Ihr Schiff meldet sich', en: 'Your ship will report in' },
  'notify.off': { de: 'Meldungen sind abgeschaltet', en: 'Notifications are switched off' },
  'notify.ask': { de: 'Soll sich Ihr Schiff melden?', en: 'Should your ship report in?' },
  'notify.tested': {
    de: 'Eine Probemeldung ist hinausgegangen. Kommt sie nicht an, sperrt das Gerät selbst — bei einer installierten App unter Einstellungen ▸ Apps ▸ Benachrichtigungen.',
    en: 'A test notice has gone out. If it does not arrive, the device itself is blocking it — for an installed app, under Settings ▸ Apps ▸ Notifications.',
  },
  'notify.whileClosed': {
    de: 'Sie erfahren, wenn ein Hafen erreicht ist und wenn die Saison schließt — auch wenn die App geschlossen ist.',
    en: 'You will hear when a harbour is reached and when the season closes — even with the app shut.',
  },
  'notify.whileOpen': {
    de: 'Sie erfahren, wenn ein Hafen erreicht ist und wenn die Saison schließt — solange die Seite geöffnet bleibt oder im Hintergrund läuft.',
    en: 'You will hear when a harbour is reached and when the season closes — as long as the page stays open or runs in the background.',
  },
  'notify.blocked': {
    de: 'Ihr Browser hat Meldungen für diese Seite gesperrt. Das läßt sich nur in den Einstellungen des Browsers wieder ändern.',
    en: 'Your browser has blocked notifications for this site. That can only be undone in the browser’s own settings.',
  },
  'install.title': { de: 'Als App auf dieses Gerät', en: 'Put it on this device as an app' },
  'install.why': {
    de: 'Vollbild, ein eigenes Symbol, und mit einem Tipp zurück am Tisch.',
    en: 'Full screen, an icon of its own, and back at the table in one tap.',
  },
  'install.whyIos': {
    de: 'Vollbild, ein eigenes Symbol — und nur so meldet sich Ihr Schiff auf iPhone und iPad, wenn es angelegt hat.',
    en: 'Full screen, an icon of its own — and on iPhone and iPad the only way your ship can tell you it has made port.',
  },
  'install.button': { de: 'Installieren', en: 'Install' },
  'install.ios': {
    de: 'Auf Teilen tippen, dann „Zum Home-Bildschirm“ — und das Spiel künftig von dort öffnen.',
    en: 'Tap Share, then “Add to Home Screen” — and open the game from there from now on.',
  },
  'install.mac': {
    de: 'In Safari: Ablage → „Zum Dock hinzufügen“.',
    en: 'In Safari: File → “Add to Dock”.',
  },
  'install.menu': {
    de: 'Im Menü des Browsers „App installieren“ wählen, oder auf das Symbol rechts in der Adresszeile klicken.',
    en: 'Choose “Install” in the browser menu, or click the icon at the right of the address bar.',
  },
  'install.unsupported': {
    de: 'Dieser Browser kann das Spiel nicht als App installieren. Öffnen Sie die Seite in einem anderen Browser — Chrome, Edge oder Safari können es — und setzen Sie sich dort mit demselben Code wieder an den Tisch.',
    en: 'This browser cannot install the game as an app. Open the page in another browser — Chrome, Edge or Safari can — and sit back down at the table there with the same code.',
  },
  'install.android': {
    de: 'Im Menü des Browsers (⋮) „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.',
    en: 'In the browser menu (⋮), choose “Install app” or “Add to Home screen”.',
  },
  'notify.why': {
    de: 'Eine Fahrt dauert echte Stunden. Mit Meldungen können Sie das Gerät weglegen und erfahren trotzdem, wenn der Hafen erreicht ist.',
    en: 'A voyage takes real hours. With notifications you can put the device down and still hear when the harbour is reached.',
  },
  'notify.allow': { de: 'Erlauben', en: 'Allow' },
  'notify.test': { de: 'Probe', en: 'Test' },
} satisfies Catalog
