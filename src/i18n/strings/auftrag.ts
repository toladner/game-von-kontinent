import type { Catalog } from '../t'

/**
 * Frachtaufträge: a shipper on the quay, a lot to carry far, a premium.
 *
 * Written as people speak on a quayside in 1950, not as a quest log. The
 * shipper asks; the consignee thanks; the order itself reads like the slip
 * a Kontor would hand across the counter.
 */
export const AUFTRAG = {
  // --- The offer --------------------------------------------------------------
  'auftrag.offer.headline': { de: 'Ein Frachtauftrag', en: 'A freight order' },
  'auftrag.offer.ask': {
    de: '„Ein Posten *{good}* muß nach *{port}*. Nehmen Sie ihn mit? Ich zahle *{premium}* über den Marktpreis.“',
    en: '“A lot of *{good}* has to go to *{port}*. Will you take it? I pay *{premium}* over the market.”',
  },
  'auftrag.slip.to': { de: 'Nach', en: 'To' },
  'auftrag.slip.premium': { de: 'Prämie', en: 'Premium' },
  'auftrag.slip.win': { de: 'Bei Lieferung', en: 'On delivery' },
  'auftrag.slip.winParts': {
    de: 'Prämie {premium} + Markt {market}',
    en: 'premium {premium} + market {market}',
  },
  'auftrag.slip.lose': { de: 'Bei Nichterfüllung', en: 'If not delivered' },
  'auftrag.slip.loseParts': {
    de: 'Vertragsstrafe · ohne Posten an Bord −{lot} mehr',
    en: 'penalty · −{lot} more without the lot aboard',
  },
  'auftrag.slip.loseLot': {
    de: 'Strafe {penalty} + fehlender Posten {lot}',
    en: 'penalty {penalty} + missing lot {lot}',
  },
  'auftrag.slip.sailing': { de: 'Gewöhnliche Fahrt', en: 'Ordinary passage' },
  'auftrag.slip.deadline': { de: 'Abzuliefern bis', en: 'Deliver by' },
  'auftrag.slip.load': { de: 'Ladung', en: 'The lot' },
  'auftrag.slip.free': { de: 'gratis vom Befrachter', en: 'free from the shipper' },
  'auftrag.offer.terms': {
    de: 'Abgeliefert wird irgendein Posten der Ware: verkauft oder verloren, darf Ersatz von überall kommen. Beschädigt kostet er ein Viertel der Prämie. Ablehnen kostet nichts; wer annimmt und nicht liefert, zahlt die Vertragsstrafe — und den geschenkten Posten, wenn er nicht mehr an Bord ist.',
    en: 'Any lot of the good may be delivered: sold or lost, a replacement from anywhere will do. Damaged, it costs a quarter of the premium. Declining costs nothing; accept and fail to deliver, and you pay the penalty — and for the free lot, if it is no longer aboard.',
  },
  'auftrag.offer.terms.frist': {
    de: 'Liegen Sie zur Frist im Zielhafen, übernimmt der Empfänger den Posten auch ohne Sie.',
    en: 'If you are lying at the destination when the time is up, the consignee takes the lot even without you.',
  },
  'auftrag.offer.accept': { de: 'Annehmen', en: 'Accept' },
  'auftrag.offer.showMap': { de: '{port} auf der Karte zeigen', en: 'Show {port} on the map' },
  'auftrag.offer.decline': { de: 'Ablehnen', en: 'Decline' },

  // --- The hand-over ----------------------------------------------------------
  'auftrag.deliver.headline': { de: 'Willkommen, Sie werden erwartet', en: 'Welcome — you were expected' },
  'auftrag.deliver.thanks': {
    de: '„Die Ladung *{good}* aus *{from}*! Pünktlich, wie versprochen. Haben Sie Dank — Ihre Prämie liegt bereit.“',
    en: '“The lot of *{good}* from *{from}*! On time, as promised. Thank you — your premium is ready.”',
  },
  'auftrag.deliver.damaged': {
    de: 'Der Posten hat unterwegs gelitten: die Prämie mindert sich um ein Viertel.',
    en: 'The lot suffered on the way: the premium is cut by a quarter.',
  },
  'auftrag.deliver.pay': {
    de: 'Prämie {premium} und Marktpreis {price}',
    en: 'Premium {premium} and market price {price}',
  },
  'auftrag.deliver.button': { de: 'Übergeben', en: 'Hand it over' },
  'auftrag.deliver.missing': {
    de: '„Sie kommen ohne die Ladung *{good}*? Bringen Sie mir einen Posten, solange die Frist läuft — gleich woher.“',
    en: '“You have come without the *{good}*? Bring me a lot while there is still time — from wherever you like.”',
  },
  'auftrag.deliver.later': { de: 'Weiter in den Hafen', en: 'On into the harbour' },

  // --- The hand-over made without the merchant (edition 8) -----------------------
  'auftrag.receipt.headline': { de: 'Zur Frist übergeben', en: 'Handed over at the deadline' },
  'auftrag.receipt.thanks': {
    de: '„Sie lagen zur Frist hier am Kai — da habe ich die Ladung *{good}* aus *{from}* selbst an Land holen lassen. Haben Sie Dank!“',
    en: '“You were lying at the quay when the time came — so I had the lot of *{good}* from *{from}* brought ashore myself. Thank you!”',
  },
  'auftrag.receipt.paid': {
    de: 'Gutgeschrieben: Prämie {premium} und Marktpreis {price}',
    en: 'Credited: premium {premium} and market price {price}',
  },

  // --- The order panel --------------------------------------------------------
  'auftrag.sheet.title': { de: 'Frachtauftrag', en: 'Freight order' },
  'auftrag.sheet.subtitle': { de: 'Ein Posten {good} nach {port}', en: 'One lot of {good} to {port}' },
  'auftrag.sheet.left': { de: 'Noch {duration}', en: '{duration} left' },
  'auftrag.sheet.lying': {
    de: 'Sie liegen in {port} — noch {duration} bis zur Frist.',
    en: 'You are lying at {port} — {duration} until the deadline.',
  },
  'auftrag.sheet.onTime': {
    de: 'Ankunft {eta}, vor der Frist {deadline}.',
    en: 'Arriving {eta}, before the deadline at {deadline}.',
  },
  'auftrag.sheet.tooLate': {
    de: 'Ankunft {eta} — erst nach der Frist {deadline}.',
    en: 'Arriving {eta} — only after the deadline at {deadline}.',
  },
  'auftrag.sheet.promise': {
    de: '„Sind Sie zur Frist am Hafen, finde ich Sie schon zur Warenübergabe.“ — der Empfänger in {port}',
    en: '“If you are in port when the time is up, I will find you for the hand-over.” — the consignee at {port}',
  },
  'auftrag.sheet.aboard': { de: 'Der Posten ist an Bord.', en: 'The lot is aboard.' },
  'auftrag.sheet.aboardDamaged': {
    de: 'Der Posten ist an Bord, aber beschädigt — ein Viertel der Prämie ist verloren, es sei denn, Sie kaufen einwandfreien Ersatz.',
    en: 'The lot is aboard, but damaged — a quarter of the premium is lost unless you buy a sound replacement.',
  },
  'auftrag.sheet.missing': {
    de: 'Kein Posten an Bord. {good} gibt es hier:',
    en: 'No lot aboard. {good} can be had here:',
  },
  'auftrag.sheet.nowhere': {
    de: 'Die Exportbank hat zur Zeit keinen Posten davon.',
    en: 'The Export Bank has no lot of it at present.',
  },
  'auftrag.sheet.open': { de: 'Hafen ansehen', en: 'Look at the harbour' },
  'auftrag.sheet.here': { de: 'hier', en: 'here' },
  'auftrag.sell.reserved': { de: 'Für den Auftrag nach {port}', en: 'For the order to {port}' },
  'auftrag.sell.confirm': { de: 'Trotzdem verkaufen', en: 'Sell it anyway' },
  'auftrag.sheet.destination': { de: 'Zielhafen ansehen', en: 'See the destination' },
  'auftrag.sheet.bound': { de: 'Das Schiff hat Kurs darauf.', en: 'The ship is bound there.' },
  'auftrag.sheet.giveUp': { de: 'Auftrag aufgeben', en: 'Give up the order' },
  'auftrag.sheet.giveUp.confirm': {
    de: 'Aufgeben — Vertragsstrafe {penalty}',
    en: 'Give up — penalty {penalty}',
  },
  'auftrag.open.title': { de: 'Ausgeschrieben', en: 'Open order' },
  'auftrag.open.here': {
    de: 'Hier sucht ein Befrachter ein Schiff: ein Posten *{good}* nach *{port}*, Prämie *{premium}*. Wer zuerst festmacht, bekommt das Angebot — die Frist beginnt erst dann.',
    en: 'A shipper here wants a ship: a lot of *{good}* to *{port}*, premium *{premium}*. The first to tie up is offered it — the deadline starts only then.',
  },
  'auftrag.open.until': { de: 'Aushang bis {when}', en: 'Posted until {when}' },
  'auftrag.offer.open': {
    de: 'Ausgeschrieben für alle — Sie sind als Erste hier.',
    en: 'Open to every house — you are the first here.',
  },
  'auftrag.bound.title': { de: 'Frachtaufträge hierher', en: 'Freight orders bound here' },
  'auftrag.bound.line': {
    de: '*{name}* bringt einen Posten *{good}* — bis {when}',
    en: '*{name}* is bringing a lot of *{good}* — by {when}',
  },
  'auftrag.theirs': {
    de: 'Ein Posten *{good}* nach *{port}* — bis {when}',
    en: 'A lot of *{good}* to *{port}* — by {when}',
  },
  'auftrag.bound.yours': {
    de: 'Sie bringen einen Posten *{good}* — bis {when}',
    en: 'You are bringing a lot of *{good}* — by {when}',
  },
  'auftrag.strip': { de: 'Frachtauftrag, noch {duration}', en: 'Freight order, {duration} left' },
  'auftrag.stripMany': {
    de: '{n} Frachtaufträge, der nächste noch {duration}',
    en: '{n} freight orders, the next with {duration} left',
  },

  // --- The paper ----------------------------------------------------------------
  'log.auftragAngeboten': {
    de: '{name} wird ein Auftrag angetragen: {good} nach {port}, Prämie {premium}.',
    en: '{name} is offered an order: {good} to {port}, premium {premium}.',
  },
  'log.auftragAngenommen': {
    de: '{name} übernimmt einen Auftrag: {good} nach {port}.',
    en: '{name} takes an order: {good} to {port}.',
  },
  'log.auftragAngenommen.offen': {
    de: '{name} war zuerst in {from} und übernimmt den ausgeschriebenen Auftrag: {good} nach {port}.',
    en: '{name} was first into {from} and takes the open order: {good} to {port}.',
  },
  /*
   * The shipper's own notice, in the telegram style of the wire: it is
   * addressed to every house at once, and the first to tie up gets it.
   */
  'log.auftragAusgeschrieben': {
    de: '{contact}, {role} in {from}: Suche Schiff für einen Posten {good} nach {port}. Prämie {premium} über Markt. Wer zuerst festmacht, bekommt ihn. — stop',
    en: '{contact}, {role} at {from}: Ship wanted for a lot of {good} to {port}. Premium {premium} over the market. First to tie up gets it. — stop',
  },
  'log.auftragZurueckgezogen': {
    de: 'In {from} ist niemand gekommen: der Auftrag nach {port} ist zurückgezogen.',
    en: 'Nobody came to {from}: the order for {port} has been withdrawn.',
  },
  'log.auftragErfuellt': {
    de: '{name} liefert {good} nach {port} — Prämie {premium}.',
    en: '{name} delivers {good} to {port} — premium {premium}.',
  },
  'log.auftragErfuellt.frist': {
    de: 'Zur Frist in {port}: der Empfänger übernimmt von {name} den Posten {good} — Prämie {premium}.',
    en: 'Deadline at {port}: the consignee takes the lot of {good} from {name} — premium {premium}.',
  },
  'log.auftragErfuellt.schluss': {
    de: 'Zum Saisonschluss in {port}: der Empfänger übernimmt von {name} den Posten {good} — Prämie {premium}.',
    en: 'At the season’s close in {port}: the consignee takes the lot of {good} from {name} — premium {premium}.',
  },
  'log.auftragVerfallen': {
    de: 'Der Auftrag von {name} ist verfallen: {good} nach {port}. Vertragsstrafe {penalty}.',
    en: 'The order of {name} has lapsed: {good} to {port}. Penalty {penalty}.',
  },
  'log.auftragAufgegeben': {
    de: '{name} gibt einen Auftrag auf: {good} nach {port}. Vertragsstrafe {penalty}.',
    en: '{name} gives up an order: {good} to {port}. Penalty {penalty}.',
  },
  'log.auftraegeEnabled': {
    de: 'Ab sofort bieten Befrachter in den Häfen Frachtaufträge an.',
    en: 'From now on, shippers in harbour offer freight orders.',
  },
  'settings.auftraege': { de: 'Frachtaufträge einführen', en: 'Bring in freight orders' },
  'settings.auftraege.confirm': { de: 'Ab jetzt mit Aufträgen', en: 'With orders from now on' },
  'settings.auftraege.hint': {
    de: 'Befrachter bieten dann ab und zu einen Posten für einen fernen Hafen an, mit Frist, Prämie und Vertragsstrafe. Gilt ab dem nächsten Hafen — der bisherige Verlauf bleibt unangetastet.',
    en: 'Shippers will then now and then offer a lot for a distant port, with a deadline, a premium and a penalty. It holds from the next harbour on — the season so far is untouched.',
  },
  'log.paid.vertragsstrafe': { de: 'Vertragsstrafe', en: 'contract penalty' },
  'auftrag.slip.penalty': { de: 'Vertragsstrafe', en: 'Penalty if missed' },

  // --- Setup --------------------------------------------------------------------
  'setup.auftraege': { de: 'Frachtaufträge', en: 'Freight orders' },
  'setup.auftraege.on': { de: 'Mit Aufträgen', en: 'With orders' },
  'setup.auftraege.on.hint': {
    de: 'Ab und zu bietet ein Befrachter im Hafen einen Posten für einen fernen Hafen an — mit Frist und hoher Prämie.',
    en: 'Now and then a shipper in harbour offers a lot for a distant port — with a deadline and a large premium.',
  },
  'setup.auftraege.off': { de: 'Ohne Aufträge', en: 'Without orders' },
  'setup.auftraege.off.hint': {
    de: 'Nur der freie Handel, wie gedruckt.',
    en: 'Free trade only, as printed.',
  },
} satisfies Catalog
