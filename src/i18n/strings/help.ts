import type { Catalog } from '../t'

/**
 * The Spielanleitung and the tutorial.
 *
 * Both are spoken by one man, Kapitän a. D. Pottkieker, who has retired from
 * the sea into explaining it. He wires rather than talks — short lines, the
 * word *stop* where a full stop would cost extra — and he is allowed a joke,
 * which the Makler on the quay is not: the Makler is at work, the Kapitän has
 * time on his hands. The rules themselves are set plainly beneath him, in
 * whole sentences, because a rule has to be read and a joke only enjoyed.
 */
export const HELP = {
  // --- The Kapitän ----------------------------------------------------------
  'guide.name': { de: 'Hinnerk Pottkieker', en: 'Hinnerk Pottkieker' },
  'guide.role': { de: 'Kapitän a. D.', en: 'Captain, retired' },
  'guide.short': { de: 'Kapitän Pottkieker', en: 'Captain Pottkieker' },
  'guide.wire': { de: 'Telegramm', en: 'Telegram' },
  'guide.stop': { de: '— stop', en: '— stop' },

  // --- The Spielanleitung ---------------------------------------------------
  'hb.title': { de: 'Spielanleitung', en: 'How to play' },
  'hb.subtitle': { de: 'Das Wichtigste, per Draht', en: 'The essentials, by wire' },
  'hb.open': { de: 'Spielanleitung', en: 'How to play' },
  'hb.close': { de: 'Schließen', en: 'Close' },
  'hb.contents': { de: 'Inhalt', en: 'Contents' },
  'hb.depesche': { de: 'Depesche {n}', en: 'Dispatch {n}' },
  'hb.greeting': {
    de: 'Hier Pottkieker, Kapitän a. D. Dreiundvierzig Jahre zur See, nur zweimal falsch abgebogen. Ich erkläre Ihnen den Handel — kurz, weil jedes Wort extra kostet',
    en: 'Pottkieker here, captain, retired. Forty-three years at sea, only twice took the wrong turning. I shall explain the trade — briefly, as every word is charged extra',
  },

  'hb.aim.title': { de: 'Worum es geht', en: 'What it is about' },
  'hb.aim.quip': {
    de: 'Billig kaufen, teuer verkaufen. Den Rest hat mein Onkel auch nie verstanden',
    en: 'Buy cheap, sell dear. My uncle never grasped the rest either',
  },
  'hb.aim.1': {
    de: 'Sie führen ein *Handelshaus* mit einem Frachtschiff. Kaufen Sie Waren dort, wo sie erzeugt werden, und verkaufen Sie sie, wo sie fehlen.',
    en: 'You run a *merchant house* with a cargo ship. Buy goods where they are produced, and sell them where they are wanted.',
  },
  'hb.aim.2': {
    de: 'Jedes Haus beginnt mit *{capital}* Betriebskapital.',
    en: 'Every house starts with *{capital}* in working capital.',
  },
  'hb.aim.3': {
    de: 'Zum Schluss verkauft jedes Schiff seine Ladung im Hafen, in dem es liegt oder den es als nächsten erreicht. Es gewinnt das größte *Vermögen*.',
    en: 'At the close every ship sells its cargo in the harbour it lies in or reaches next. The greatest *worth* wins.',
  },

  'hb.buy.title': { de: 'Im Hafen: einkaufen', en: 'In harbour: buying' },
  'hb.buy.quip': {
    de: 'Nicht alles Geld in Kaffee stecken. Die Steuer kommt immer dann, wenn man sie nicht brauchen kann',
    en: 'Do not put every penny into coffee. The tax always calls when it is least convenient',
  },
  'hb.buy.1': {
    de: 'Unten auf der Karte: *Hafen* öffnet den Hafen, in dem Ihr Schiff liegt. Der Makler dort sagt, was als Nächstes zu tun ist.',
    en: 'At the foot of the chart, *Harbour* opens the harbour your ship lies in. The broker there tells you what to do next.',
  },
  'hb.buy.2': {
    de: 'Unter *Angebot* steht, was der Hafen ausführt, mit dem Einkaufspreis.',
    en: 'Under *On offer* is what the harbour exports, at its buying price.',
  },
  'hb.buy.3': {
    de: 'Je Hafenbesuch höchstens *{n} Waren*, von jeder Sorte nur ein Posten. Die Exportbank hat von jeder Ware nur {copies} Karten.',
    en: 'At most *{n} goods* per call, and one lot of each kind. The export bank holds only {copies} cards of each good.',
  },
  'hb.buy.4': {
    de: 'Behalten Sie Barmittel zurück: Steuern, Gebühren und Versicherungen kommen unangemeldet. Reicht die Kasse nicht, wird Ladung zu {distress} % des Einkaufs zwangsverkauft.',
    en: 'Keep some cash back: taxes, dues and insurance arrive unannounced. If the till cannot meet them, cargo is sold off at {distress} % of its cost.',
  },

  'hb.sell.title': { de: 'Im Hafen: verkaufen', en: 'In harbour: selling' },
  'hb.sell.quip': {
    de: 'Kohle nach Newcastle bringen ist ein Witz. Kein guter, und kein einträglicher',
    en: 'Coals to Newcastle is a joke. Not a good one, and not a profitable one',
  },
  'hb.sell.1': {
    de: 'Unter *Ladung* verkaufen Sie, was an Bord ist.',
    en: 'Under *Cargo* you sell what is aboard.',
  },
  'hb.sell.2': {
    de: 'Den *vollen Preis* zahlt nur ein Hafen, der die Ware nicht selbst ausführt. Wo sie selbst geführt wird, gibt es nur den Verlustpreis: {glut} % des Einkaufs.',
    en: 'Only a harbour that does not export the good itself pays the *full price*. Where it is shipped from, you get the loss price: {glut} % of cost.',
  },
  'hb.sell.3': {
    de: 'Havarierte Posten bringen nur {damaged} % des Erlöses.',
    en: 'A damaged lot fetches only {damaged} % of the proceeds.',
  },
  'hb.sell.4': {
    de: 'Der Reiter *Wohin?* zeigt, welche Häfen Ihre Ladung nehmen, was sie einbringt und wie weit es ist.',
    en: 'The *Where to?* tab shows which harbours will take your cargo, what it fetches and how far it is.',
  },

  'hb.realtime.title': { de: 'Fahrt in Echtzeit', en: 'Sailing in real time' },
  'hb.realtime.quip': {
    de: 'Das Schiff fährt auch, wenn Sie schlafen. Ich habe das früher selbst so gemacht',
    en: 'The ship sails on while you sleep. I used to do the same myself',
  },
  'hb.realtime.1': {
    de: 'Einen Hafen auf der Karte antippen und *Kurs setzen* — oder im Reiter *Wohin?* gleich bei der Ladung.',
    en: 'Tap a harbour on the chart and *Set a course* — or do it from the *Where to?* tab, beside the cargo.',
  },
  'hb.realtime.2': {
    de: 'Die Fahrt dauert echte Zeit, und das Schiff fährt weiter, auch wenn niemand zusieht.',
    en: 'The passage takes real time, and the ship sails on with nobody watching.',
  },
  'hb.realtime.loading': {
    de: 'Vor jedem Ablegen wird *geladen*: so lange wie {pips} Punkte Fahrt, {pace} also *{duration}*. Ein direkter Kurs ist darum schneller als mehrere kurze Etappen über dieselbe Strecke, denn jeder Zwischenhalt kostet die Ladezeit von neuem. Häfen, an denen ein Kurs nur vorbeiführt, kosten nichts. Solange geladen wird, darf noch gekauft werden.',
    en: 'Before every departure the ship is *loaded*: as long as {pips} marks of sailing, {pace} that is *{duration}*. A direct course is therefore quicker than several short legs over the same water, as every stop costs the loading time again. Harbours a course merely passes cost nothing. While she is loading you may still buy.',
  },
  'hb.realtime.loading.here': { de: 'an diesem Tisch', en: 'at this table' },
  'hb.realtime.loading.default': {
    de: 'bei {pace} je Punkt',
    en: 'at {pace} a mark',
  },
  'hb.realtime.3': {
    de: 'Auf hoher See dreht kein Schiff bei: ein neuer Kurs gilt ab dem nächsten Punkt.',
    en: 'No ship turns on the spot at sea: a new course takes effect from the next mark.',
  },
  'hb.realtime.turn': {
    de: 'Liegt das neue Ziel hinter Ihnen, läuft das Schiff den nächsten Hafen an, wendet dort und kommt zurück.',
    en: 'If the new destination lies astern, the ship runs on to the next harbour, puts about there and comes back.',
  },
  'hb.realtime.4': {
    de: 'Es gibt keine Züge: jedes Haus handelt, wann es will. Die Saison schließt zur angesetzten Stunde — die Uhr steht oben rechts.',
    en: 'There are no turns: every house trades when it likes. The season closes at the appointed hour — the clock is at the top right.',
  },

  'hb.dice.title': { de: 'Fahrt mit Würfel', en: 'Sailing by dice' },
  'hb.dice.quip': {
    de: 'Würfeln ist wie Wetter. Man kann sich beschweren, aber es hört nicht zu',
    en: 'Dice are like weather. You may complain, but they do not listen',
  },
  'hb.dice.1': {
    de: 'Wer am Zug ist, *würfelt* und tippt dann die grünen Punkte an, einen je Auge.',
    en: 'Whoever’s turn it is *throws*, then taps the green marks, one per pip.',
  },
  'hb.dice.2': {
    de: 'Pendeln ist verboten: auf See wendet kein Schiff auf der Stelle.',
    en: 'No shuttling: at sea no ship turns on the spot.',
  },
  'hb.dice.3': {
    de: 'Wer auf freier See auf dem Punkt eines anderen Schiffes stehen bleibt, hat einen *Zusammenstoß*: er zahlt {collision} % von dessen Ladungswert und setzt einmal aus.',
    en: 'Stop at sea on the mark another ship is lying on and you have a *collision*: you pay {collision} % of her cargo’s value and miss a turn.',
  },
  'hb.dice.4': {
    de: 'Auf einem *roten Feld* der Rundenleiste hebt, wer einen Hafen anläuft, vor dem Verkauf eine Konjunkturkarte ab und muss mindestens eine fremde Ware verkaufen (Verkaufszwang).',
    en: 'On a *red square* of the round track, whoever makes port turns a market card before selling, and must sell at least one foreign good (forced sale).',
  },
  'hb.dice.5': {
    de: 'Nach {rounds} Runden ist Schluss: in der letzten läuft jedes Schiff ohne Würfel den nächsten Hafen an und verkauft dort alles.',
    en: 'After {rounds} rounds it is over: in the last, every ship runs to the next harbour without a throw and sells everything there.',
  },

  'hb.market.title': { de: 'Konjunktur und Weltmarkt', en: 'Market cards and the world market' },
  'hb.market.quip': {
    de: 'Hausse heißt: alle freuen sich. Baisse heißt: alle haben es vorher gewusst',
    en: 'A boom means everyone is pleased. A slump means everyone saw it coming',
  },
  'hb.market.1': {
    de: 'Konjunkturkarten heben oder senken die Verkaufspreise, erheben Steuern, Versicherungen und Gebühren oder bringen ein Telegramm mit Geld.',
    en: 'Market cards raise or lower selling prices, levy taxes, insurance and dues, or bring a telegram with money in it.',
  },
  'hb.market.2': {
    de: 'Steuer und Versicherung treffen alle Häuser, ob im Hafen oder auf See — aber nicht zweimal kurz hintereinander.',
    en: 'Tax and insurance fall on every house, in harbour or at sea — but not twice in quick succession.',
  },
  'hb.market.realtime': {
    de: 'In Echtzeit wird der Weltmarkt in festen Abständen neu notiert und gilt für alle bis zur nächsten Notierung. Oben in der Leiste steht er als ±%.',
    en: 'In real time the world market is quoted afresh at fixed intervals and holds for everyone until the next quotation. The strip at the top shows it as ±%.',
  },
  'hb.market.extended': {
    de: 'Mit der erweiterten Konjunktur kommen Stürme, Seeräuber, Hausse und Baisse über einzelnen Erdteilen und örtliche Gebühren dazu. Auf See ist die Ladung in Gefahr, im Hafen liegt sie sicher.',
    en: 'The extended deck adds storms, pirates, booms and slumps over single continents, and local dues. At sea the cargo is at risk; in harbour it lies safe.',
  },
  'hb.market.load': {
    de: 'Ein voller Laderaum fährt schlechter: jeder Posten an Bord wird einzeln ausgewürfelt, und sein Risiko wächst mit jedem Posten daneben.',
    en: 'A full hold rides worse: every lot aboard is rolled for, and its risk grows with each lot stowed beside it.',
  },

  'hb.orders.title': { de: 'Frachtaufträge', en: 'Freight orders' },
  'hb.orders.quip': {
    de: 'Pünktlich sein ist eine Tugend. Pünktlich sein gegen Prämie ist ein Geschäft',
    en: 'Punctuality is a virtue. Punctuality for a premium is a business',
  },
  'hb.orders.1': {
    de: 'Ab und zu bietet ein Befrachter im Hafen einen Posten für einen fernen Hafen an: mit *Frist*, *Prämie* über dem Marktpreis und *Vertragsstrafe*. Ablehnen kostet nichts. Die Frist lässt Ihnen doppelt so lange, wie die Fahrt auf direktem Weg dauert (längstens bis Saisonschluss): Zeit genug für einen Abstecher, nicht für eine Weltreise.',
    en: 'Now and then a shipper on the quay offers a lot for a distant harbour: with a *deadline*, a *premium* over the market and a *penalty*. Declining costs nothing. The deadline gives you twice as long as the direct voyage takes (at most until the season’s close): time enough for a detour, not for a voyage round the world.',
  },
  'hb.orders.2': {
    de: 'Wer annimmt, bekommt einen Posten gratis an Bord. Geliefert werden darf aber jeder Posten der Ware, gleich woher: den geschenkten dürfen Sie unterwegs verkaufen, wo er gut bezahlt wird, und anderswo einen neuen derselben Ware einkaufen. Ein beschädigter Posten kostet ein Viertel der Prämie.',
    en: 'Accept, and a lot comes aboard free. Any lot of the good will do for delivery, from anywhere: you may sell the free one on the way where it pays well, and buy another of the same good somewhere else. A damaged lot costs a quarter of the premium.',
  },
  'hb.orders.3': {
    de: 'Wer nicht rechtzeitig liefert oder aufgibt, zahlt die Vertragsstrafe ({penalty} % der Prämie) — und den geschenkten Posten, wenn er nicht mehr an Bord ist.',
    en: 'Miss the deadline or give up, and you pay the penalty ({penalty} % of the premium) — and for the free lot, if it is no longer aboard.',
  },
  'hb.orders.auto': {
    de: 'Liegt Ihr Schiff zur Frist oder zum Saisonschluss im Zielhafen, übernimmt der Empfänger den Posten auch ohne Sie.',
    en: 'If your ship lies in the destination when the deadline or the season’s close comes, the consignee takes the lot without you.',
  },
  'hb.orders.many': {
    de: 'Mehrere Aufträge zugleich sind erlaubt. *Ausgeschriebene* Aufträge gelten allen Häusern: wer zuerst festmacht, bekommt das Angebot.',
    en: 'Several orders at once are allowed. *Open* orders are for every house: whoever ties up first is offered it.',
  },

  'hb.fleet.title': { de: 'Die Flotte', en: 'The fleet' },
  'hb.fleet.quip': {
    de: 'Zwei Schiffe, doppelte Sorgen. Aber auch doppelter Kaffee',
    en: 'Two ships, twice the worry. But also twice the coffee',
  },
  'hb.fleet.1': {
    de: 'In Häfen mit Werft lassen sich bis zu {n} Schiffe je Haus kaufen — Schoner, Dampfer, Großfrachter, jedes mit eigenem Laderaum und Tempo.',
    en: 'In harbours with a yard a house may buy up to {n} ships — schooner, steamer, heavy freighter, each with its own hold and pace.',
  },
  'hb.fleet.2': {
    de: 'Im Register mit dem Anker wechseln Sie mit *Übersteigen* das Schiff, das Sie führen.',
    en: 'In the register under the anchor, *Go aboard her* changes the ship you command.',
  },

  'hb.house.title': { de: 'Ihr Haus und die anderen', en: 'Your house and the others' },
  'hb.house.quip': {
    de: 'Konkurrenz belebt das Geschäft. Sagt immer der, der vorne liegt',
    en: 'Competition is good for business. So says whoever is in front',
  },
  'hb.house.1': {
    de: 'Ihr Bildnis oben links öffnet das *Kontor*: Kasse, Laderaum, Rangliste.',
    en: 'Your portrait at the top left opens the *counting house*: accounts, hold, standings.',
  },
  'hb.house.2': {
    de: 'Ein Schiff auf der Karte antippen zeigt dessen Haus; ein Hafen zeigt, was er ausführt, was er Ihnen abnimmt und wer dort liegt. *In der Nähe* führt zu dem, was darunter verdeckt ist.',
    en: 'Tap a ship on the chart to see her house; a harbour shows what it exports, what it will take off you, and who lies there. *Nearby* leads to whatever is hidden underneath.',
  },
  'hb.house.3': {
    de: 'Unter *Nachrichten* steht alles, was geschehen ist. Spielen mehrere Geräte an einem Tisch, lassen sich dort Telegramme an alle aufgeben.',
    en: 'Under *News* is everything that has happened. Where a table is played across several devices, telegrams to all can be handed in there.',
  },
  'hb.house.4': {
    de: 'Das *Zahnrad* öffnet die Einstellungen: Sprache, Mitteilungen, Code des Tisches — und diese Anleitung.',
    en: 'The *gear* opens Settings: language, notices, the table code — and this guide.',
  },

  'hb.table.title': { de: 'Diese Partie', en: 'This table' },
  'hb.table.quip': {
    de: 'Regeln sind Regeln. Außer sie werden geändert, dann sind es neue Regeln',
    en: 'Rules are rules. Unless they are changed; then they are new rules',
  },
  'hb.table.edition': { de: 'Regelstand', en: 'Rules edition' },
  'hb.table.editionValue': { de: 'Nr. {n}', en: 'No. {n}' },
  'hb.table.editionNote': {
    de: 'Eine Partie spielt nach dem Regelstand, unter dem sie eröffnet wurde. Den neuesten übernimmt der Gastgeber unter Einstellungen.',
    en: 'A table plays the rules edition it was opened under. The host adopts the newest under Settings.',
  },
  'hb.table.current': { de: 'Neue Partien: Regelstand Nr. {n}', en: 'New tables: rules edition No. {n}' },
  'hb.table.pace': { de: '{n} Sek. je Punkt', en: '{n} sec a mark' },

  // --- The tutorial ---------------------------------------------------------
  'tour.title': { de: 'Tutorial', en: 'Tutorial' },
  'tour.blurb': {
    de: 'Das Tutorial: eine Übungspartie mit Kapitän Pottkieker: Schritt für Schritt durch Hafen, Einkauf, Kurs, Verkauf und Frachtauftrag. Die Schiffe fahren dort in Sekunden.',
    en: 'The tutorial: a practice table with Captain Pottkieker: step by step through harbour, buying, course, selling and freight orders. The ships sail there in seconds.',
  },
  'tour.fromGame': {
    de: 'Ihre Partie bleibt, wie sie ist, und die Schiffe fahren weiter. „Tutorial beenden“ bringt Sie zu ihr zurück.',
    en: 'Your game stays as it is, and its ships sail on. “End the tutorial” brings you back to it.',
  },
  'tour.start': { de: 'Tutorial beginnen', en: 'Start the tutorial' },
  'tour.name': { de: 'Lehrling', en: 'Apprentice' },
  'tour.rival': { de: 'Konsul Krösus', en: 'Consul Croesus' },
  'tour.closeSheet': {
    de: 'Erst das offene Blatt schließen: nach unten ziehen, ✕ oder Esc.',
    en: 'Close the open sheet first: drag it down, ✕ or Esc.',
  },
  'tour.badge': { de: 'Tutorial · Übungspartie', en: 'Tutorial · practice table' },
  'tour.step': { de: '{n}/{total}', en: '{n}/{total}' },
  'tour.next': { de: 'Weiter', en: 'Next' },
  'tour.end': { de: 'Tutorial beenden', en: 'End the tutorial' },
  'tour.endBack': { de: 'Beenden · zurück zur Partie', en: 'End · back to your game' },
  'tour.hide': { de: 'Einklappen', en: 'Fold away' },
  'tour.unfold': { de: 'Aufklappen', en: 'Unfold' },
  'tour.show': { de: 'Pottkieker', en: 'Pottkieker' },
  'tour.keepGoing': { de: 'Weiter üben', en: 'Keep practising' },
  'tour.settingsNote': {
    de: 'Sie sind im Tutorial. Nichts hiervon wird gespeichert.',
    en: 'You are in the tutorial. None of this is saved.',
  },

  'tour.s.welcome': {
    de: 'Moin. Pottkieker hier, Ihr Lehrherr für heute. Dies ist eine Übungspartie, sie zählt nicht und wird nicht gespeichert. Die Schiffe fahren im Eiltempo, damit wir vor dem Abendbrot fertig sind',
    en: 'Ahoy. Pottkieker here, your master for the day. This is a practice table: it does not count and is not saved. The ships sail at a gallop so that we are done before supper',
  },
  'tour.s.harbour': {
    de: 'Ihr Schiff liegt im Heimathafen. Tippen Sie unten auf den grünen Knopf *Hafen*, dann gehen wir an Land. Ihren Hafen auf der Karte antippen ginge auch. Festes Schuhwerk empfohlen',
    en: 'Your ship lies in her home port. Tap the green *Harbour* button at the bottom and we go ashore. Tapping your harbour on the chart works too. Sensible shoes advised',
  },
  'tour.s.ashore': {
    de: 'Der Makler begrüßt Sie. Er redet gern, er wird nach Worten bezahlt. Tippen Sie auf *Hafen betreten*',
    en: 'The broker greets you. He likes to talk; he is paid by the word. Tap *Go ashore*',
  },
  'tour.s.guide': {
    de: 'Dieser grüne Zettel ist der Makler. In jedem Hafen sagt er, was als Nächstes zu tun ist. Er irrt sich selten, ich öfter',
    en: 'This green slip is the broker. In every harbour he says what to do next. He is rarely wrong; I am more often',
  },
  'tour.s.tabs': {
    de: 'Jeder Hafen geht in drei Schritten, von links nach rechts: *Ladung* verkaufen, *Angebot* einkaufen, *Wohin?* Kurs setzen. Der Knopf unten führt Sie der Reihe nach hindurch. Erst verkaufen, dann kaufen: sonst fehlt das Geld',
    en: 'Every harbour goes in three steps, left to right: sell from *Cargo*, buy from *On offer*, set a course under *Where to?*. The button at the bottom walks you through them in turn. Sell first, then buy: otherwise the money is missing',
  },
  'tour.s.buyTab': {
    de: 'Noch ist nichts an Bord, unter *Ladung* gibt es also nichts zu verkaufen. Gleich weiter: Reiter *Angebot* antippen. Was hier wächst, steht dort, mit Preis',
    en: 'Nothing is aboard yet, so there is nothing to sell under *Cargo*. Straight on: tap the *On offer* tab. What grows here is listed there, with its price',
  },
  'tour.s.buy': {
    de: 'Kaufen Sie *zwei* Waren, je eine Karte antippen. Mehr als zwei je Hafen gehen nicht, von jeder Sorte ein Posten. Gier ist hier ausnahmsweise geregelt',
    en: 'Buy *two* goods, a tap on each card. No more than two per harbour, one lot of each. Greed, for once, has rules',
  },
  'tour.s.whereTab': {
    de: 'Nun der Reiter *Wohin?*: welcher Hafen Ihre Ware nimmt, was er zahlt und wie weit es ist',
    en: 'Now the *Where to?* tab: which harbour takes your goods, what it pays and how far it is',
  },
  'tour.s.course': {
    de: 'Tippen Sie bei einem Hafen auf *Kurs setzen*. Ebenso gut ginge es über die Karte: Hafen antippen, Kurs setzen. Viele Wege führen nach Rom, sofern Rom einen Hafen hat',
    en: 'Tap *Set a course* beside a harbour. The chart works as well: tap a harbour, set a course. All roads lead to Rome, provided Rome has a harbour',
  },
  'tour.s.underway': {
    de: 'Leinen los! Unten steht Ziel und Ankunft; ein Druck darauf zeigt das Ziel auf der Karte. Während sie fährt, sehen wir uns um',
    en: 'Cast off! Below are destination and arrival; a tap shows the destination on the chart. While she sails, we look about',
  },
  'tour.s.house': {
    de: 'Tippen Sie auf Ihr Bildnis oben links. Gut getroffen, nebenbei',
    en: 'Tap your portrait at the top left. A good likeness, by the way',
  },
  'tour.s.kontor': {
    de: 'Ihr Kontor: Barmittel, Warenwert, Vermögen und die Rangliste. Mit Ihnen fährt *Konsul Krösus*, reich und eitel; sein Schiff auf der Karte antippen zeigt sein Kontor. Spionage ist hier ausdrücklich erlaubt',
    en: 'Your counting house: cash, value of goods, worth and the standings. *Consul Croesus* sails with you, rich and vain; tap his ship on the chart for his house. Spying is expressly permitted',
  },
  'tour.s.season': {
    de: 'Oben rechts läuft die *Saison* ab. Tippen Sie darauf',
    en: 'At the top right the *season* is running out. Tap it',
  },
  'tour.s.seasonSheet': {
    de: 'Hier steht, wann die Saison schließt und was der *Weltmarkt* treibt. Eben hat die Börse gemeldet: das gilt für alle Verkäufe, bis zur nächsten Notierung. Die ±%-Anzeige oben sagt dasselbe in kurz. Wie ich',
    en: 'Here is when the season closes and what the *world market* is up to. The exchange has just reported: it holds for every sale until the next quotation. The ±% in the strip says the same, briefly. Like me',
  },
  'tour.s.news': {
    de: 'Ein Telegramm! Die rote Zahl oben zählt, was neu über den Draht kam. Tippen Sie auf die *Nachrichten*: dort steht alles, was geschieht. Auch das, was Sie lieber nicht wüssten',
    en: 'A telegram! The red figure at the top counts what has come over the wire. Tap the *News*: everything that happens is there. Including what you would rather not know',
  },
  'tour.s.reply': {
    de: 'Konsul Krösus wird frech. Antworten Sie ihm: ins Formular *Telegramm an alle* schreiben und *Aufgeben*. Kurz fassen, jedes Wort kostet',
    en: 'Consul Croesus is getting cheeky. Answer him: write in the *Telegram to all* form and *Hand it in*. Keep it short; every word costs',
  },
  'tour.s.replied': {
    de: 'Und schon hat er geantwortet. Der Mann schläft nie, er zählt nachts sein Geld. So redet man am Tisch miteinander, und alle lesen mit',
    en: 'And he has answered already. The man never sleeps; he counts his money at night. That is how a table talks, and everyone reads along',
  },
  'tour.rival.wire': {
    de: 'Willkommen im Geschäft, Lehrling. Die besten Häfen sind leider schon vergeben. Gruß, Krösus',
    en: 'Welcome to the trade, apprentice. The best harbours are taken, I am afraid. Regards, Croesus',
  },
  'tour.rival.answer': {
    de: 'Mutige Worte. Wir sehen uns in der Rangliste. Krösus',
    en: 'Brave words. See you in the standings. Croesus',
  },
  'tour.s.arrive': {
    de: 'Blatt zuschieben und warten, bis das Schiff einläuft. Ein paar Sekunden nur. Früher waren es Wochen, und wir hatten nicht einmal Nachrichten',
    en: 'Push the sheet away and wait for her to make port. Only a few seconds. It used to be weeks, and we had no news to read',
  },
  'tour.s.harbour2': {
    de: 'Angekommen! Wieder unten der grüne Knopf *Hafen*',
    en: 'Arrived! The green *Harbour* button at the bottom again',
  },
  'tour.s.sell': {
    de: 'Hier wird verkauft: unter *Ladung* eine Karte antippen. Den vollen Preis zahlt nur ein Hafen, der die Ware nicht selbst ausführt. Was hier nichts bringt, fährt weiter mit',
    en: 'Here we sell: tap a card under *Cargo*. Only a harbour that does not export the good pays the full price. Whatever fetches nothing here sails on with us',
  },
  'tour.s.buy2': {
    de: 'Und wieder einkaufen: Reiter *Angebot*, *zwei* Waren. Wer mit halbem Laderaum fährt, verdient nur halbe Seeluft',
    en: 'And buy again: the *On offer* tab, *two* goods. Sail half empty and you earn half the sea air',
  },
  'tour.s.course2': {
    de: 'Und weiter zum nächsten Hafen: Reiter *Wohin?*, *Kurs setzen*. Ein Kaufmann, der stillsteht, ist ein Denkmal',
    en: 'And on to the next harbour: the *Where to?* tab, *Set a course*. A merchant who stands still is a monument',
  },
  'tour.s.arrive2': {
    de: 'Blatt zuschieben und auf die Ankunft warten. Im nächsten Hafen wartet jemand auf Sie',
    en: 'Push the sheet away and wait for her to make port. Somebody is waiting for you at the next harbour',
  },
  'tour.s.offer': {
    de: 'Ein Befrachter! Er hat einen Posten, der in einen fernen Hafen muss, und zahlt eine *Prämie* über dem Marktpreis. Lesen wir erst das Kleingedruckte. Das hat mich einmal ein Schiff gekostet',
    en: 'A shipper! He has a lot that must go to a far harbour, and pays a *premium* over the market. Let us read the small print first. It once cost me a ship',
  },
  'tour.s.offerWin': {
    de: 'Der Frachtbrief. Die Ware bekommen Sie *gratis* an Bord. *Bei Lieferung* gibt es Prämie und Marktpreis zusammen. Selten verdient man so leicht',
    en: 'The waybill. The goods come aboard *free*. *On delivery* you get the premium and the market price together. Money rarely comes so easily',
  },
  'tour.s.offerLose': {
    de: '*Bei Nichterfüllung* zahlen Sie die Vertragsstrafe, und ist der Posten weg, auch seinen Preis. *Abzuliefern bis*: die Frist. Pünktlichkeit zahlt sich hier ausnahmsweise wirklich aus',
    en: '*If not delivered* you pay the penalty, and if the lot is gone, its price as well. *Deliver by*: the deadline. For once punctuality really does pay',
  },
  'tour.s.offerMap': {
    de: 'Wo liegt das überhaupt? Dieser Knopf zeigt den Zielhafen auf der Karte. Ich habe früher Globen benutzt, aber die rollen vom Tisch',
    en: 'Where is that, anyway? This button shows the destination on the chart. I used to use globes, but they roll off the table',
  },
  'tour.s.accept': {
    de: 'Einverstanden? Tippen Sie *Annehmen*. Ablehnen kostet nichts, aber dann lernen Sie nichts',
    en: 'Agreed? Tap *Accept*. Declining costs nothing, but then you learn nothing',
  },
  'tour.s.orderLot': {
    de: 'Da liegt er im Laderaum, rot gestempelt: der Posten für den Auftrag. Den bringen wir bis zur Frist ans Ziel',
    en: 'There it is in the hold, stamped in red: the lot for the order. We take it to its destination before the deadline',
  },
  'tour.s.orders': {
    de: 'Laufende Aufträge stehen oben in der Leiste, mit der Restzeit. Tippen Sie darauf',
    en: 'Orders in hand sit in the strip at the top, with the time left. Tap it',
  },
  'tour.s.orderSheet': {
    de: 'Ziel, Frist, und ob der Posten an Bord ist. Mehr steht in der *Spielanleitung*, für die Stunden auf See',
    en: 'Destination, deadline, and whether the lot is aboard. There is more in *How to play*, for the hours at sea',
  },
  'tour.s.deliverSee': {
    de: 'Und nun wird geliefert. *Zielhafen ansehen* antippen',
    en: 'And now we deliver. Tap *See the destination*',
  },
  'tour.s.deliverCourse': {
    de: 'Da liegt er. *Kurs setzen*, und die Ware ist unterwegs. Pünktliche Lieferanten bekommen zu Weihnachten Karten',
    en: 'There she lies. *Set a course*, and the goods are on their way. Punctual carriers get cards at Christmas',
  },
  'tour.s.deliverSail': {
    de: 'Blatt zuschieben und warten. Der Empfänger zählt schon die Minuten',
    en: 'Push the sheet away and wait. The consignee is already counting the minutes',
  },
  'tour.s.deliver': {
    de: 'Er steht schon am Kai. *Übergeben*, und Prämie und Marktpreis gehören Ihnen',
    en: 'He is waiting on the quay already. *Hand it over*, and premium and market price are yours',
  },
  'tour.s.compare': {
    de: 'Nicht jeder Hafen bringt gleich viel. Rechts der Gewinn, darunter die Fahrzeit und welche Waren er nimmt; was er nicht nimmt, bleibt rot vermerkt an Bord. Weiter weg zahlt oft besser, kostet aber Zeit. Vergleichen lohnt',
    en: 'Not every harbour pays alike. On the right the profit, below it the voyage time and which goods it takes; whatever it does not take is marked in red and stays aboard. Further away often pays better, but costs time. Comparing pays',
  },
  'tour.s.install': {
    de: 'Weiter unten: das Spiel *als App* auf dieses Gerät. Vollbild, ein eigenes Symbol, und man findet es wieder wie seine Pfeife',
    en: 'Further down: the game *as an app* on this device. Full screen, an icon of its own, and as easy to find again as one’s pipe',
  },
  'tour.s.notify': {
    de: 'Und *Benachrichtigungen*: dann meldet sich Ihr Schiff, wenn es anlegt, auch bei geschlossenem Spiel. *Erlauben*, und mit *Probe* kommt gleich eine zum Ausprobieren',
    en: 'And *notifications*: your ship then reports when she makes port, even with the game closed. *Allow*, and *Test* sends one straight away to try',
  },
  'tour.s.map': {
    de: 'Unterwegs ein Blick auf die Karte: Blatt zuschieben und einen *anderen Hafen auf der Karte* antippen',
    en: 'A look at the chart while she sails: push the sheet away and tap *another harbour on the chart*',
  },
  'tour.s.preview': {
    de: 'Die Hafenkarte: was er ausführt, was er Ihnen abnimmt, wer in der Nähe ist. Mit *Kurs ändern* führen Sie dorthin. Diesmal nicht, wir bleiben auf Kurs',
    en: 'The harbour card: what it exports, what it will take off you, who is nearby. *Change course* would take you there. Not this time; we hold our course',
  },
  'tour.s.settings': {
    de: 'Zuletzt das *Zahnrad* oben rechts: die Einstellungen',
    en: 'Last, the *gear* at the top right: Settings',
  },
  'tour.s.settingsSheet': {
    de: 'Hier liegt die *Spielanleitung*, falls Sie etwas vergessen. Und hier beenden Sie das Tutorial',
    en: 'The *How to play* guide lives here, should you forget anything. And here you end the tutorial',
  },
  'tour.s.done': {
    de: 'Gut gemacht, Lehrling! Sie können nun handeln. Üben Sie ruhig weiter, oder zurück an Land mit *Tutorial beenden*. Ich gehe jetzt Pfeife rauchen',
    en: 'Well done, apprentice! You can trade now. Practise on if you like, or go ashore with *End the tutorial*. I am off to smoke my pipe',
  },
} satisfies Catalog
