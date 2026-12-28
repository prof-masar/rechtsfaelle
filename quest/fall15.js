/* Fall 15 unverändert aus recht_fall15.json (Lehrplan-Ergänzung 28.12.2026, Vorschau) */
window.FALL15 = {
 "id": "recht-fall15-ratenkauf",
 "fach": "Recht",
 "gebiet": "Verfahren und Schulden",
 "klasse": "Zivilverfahren · Exekution · Insolvenz",
 "titel": "Vom Kauf auf Raten zur Pfändung",
 "text_pro_schritt": true,
 "vorab_hinweis": "Fiktiver Lernfall. Personen und Geschehen sind erfunden. Es gilt österreichisches Recht.",
 "einleitung": "Nico A. kauft ein neues Handy um 960 € und vereinbart zwölf Monatsraten. Nach vier Raten zahlt er nicht mehr. Der Händler schickt ihm eine Mahnung. Nico legt den Brief zur Seite.",
 "figur": {
  "name": "Justizia",
  "rolle": "Rechtsberatung",
  "emoji": "⚖️",
  "farbe": "#2f4f7f"
 },
 "stand": "2026-12-28",
 "rechtsstand": "Dezember 2026",
 "hauptnormen": [
  "§ 248 Abs 2 Zivilprozessordnung (ZPO)",
  "§ 1 Z 3 Exekutionsordnung (EO)",
  "§ 291a EO",
  "§ 182 Abs 1 Insolvenzordnung (IO)"
 ],
 "quellen": [
  "§ 1334 Allgemeines bürgerliches Gesetzbuch (ABGB) (Verzug)",
  "§ 244 Abs 1 Zivilprozessordnung (ZPO) (Zahlungsbefehl im Mahnverfahren)",
  "§ 248 Abs 1 und 2 ZPO (Einspruch, vier Wochen)",
  "§ 249 Abs 1 ZPO (Einspruch setzt Zahlungsbefehl außer Kraft)",
  "§ 1 Z 1 und Z 3 Exekutionsordnung (EO) (Urteil und Zahlungsbefehl als Exekutionstitel)",
  "§ 291a EO (unpfändbarer Freibetrag, Existenzminimum)",
  "§ 66 Abs 1 Insolvenzordnung (IO) (Zahlungsunfähigkeit)",
  "§ 182 Abs 1 IO (Schuldenregulierungsverfahren beim Bezirksgericht)",
  "§ 199 Abs 2 IO (Tilgungsplan drei Jahre, Abschöpfungsplan fünf Jahre)",
  "§ 213 Abs 1 IO (Restschuldbefreiung)"
 ],
 "schritte": [
  {
   "abschnitt": "Teil 1 – Die Mahnung",
   "zusatz": "Der Händler schreibt: „Zahlen Sie die offenen Raten, sonst schicken wir den Exekutor.“ Ein Gericht war noch nicht beteiligt.",
   "text": "Darf der Händler wegen dieser Mahnung schon pfänden lassen?",
   "optionen": [
    {
     "text": "Nein. Eine Mahnung ist noch kein Exekutionstitel.",
     "richtig": true,
     "feedback": "Richtig. Pfänden darf man erst mit einem Exekutionstitel, zum Beispiel einem Urteil oder einem Zahlungsbefehl, gegen den kein Einspruch mehr möglich ist (§ 1 Exekutionsordnung [EO]). Eine Mahnung ist nur die Erinnerung, eine fällige Schuld zu zahlen."
    },
    {
     "text": "Ja. Wer gemahnt wurde und nicht zahlt, kann sofort gepfändet werden.",
     "richtig": false,
     "feedback": "Nein. Ohne Exekutionstitel gibt es keine gerichtliche Pfändung (§ 1 Exekutionsordnung [EO])."
    },
    {
     "text": "Ja, wenn die Mahnung per Einschreiben kommt.",
     "richtig": false,
     "feedback": "Nein. Auch ein eingeschriebener Brief des Händlers ist kein Exekutionstitel (§ 1 Exekutionsordnung [EO])."
    }
   ],
   "theorie": "Wer einen vereinbarten Zahlungstag versäumt, kommt in Verzug (§ 1334 Allgemeines bürgerliches Gesetzbuch [ABGB]). Der Gläubiger darf mahnen. Die Mahnung ist aber noch keine gerichtliche Entscheidung. Für eine Pfändung braucht es einen Exekutionstitel (§ 1 Exekutionsordnung [EO]).",
   "wiederholung": {
    "frage": "Ist eine Mahnung schon ein Exekutionstitel?",
    "optionen": [
     {
      "text": "Nein",
      "richtig": true
     },
     {
      "text": "Ja",
      "richtig": false
     }
    ]
   }
  },
  {
   "abschnitt": "Teil 1 – Die Mahnung",
   "zusatz": "Nico zahlt weiter nicht. Der Händler klagt die offenen Raten beim Bezirksgericht ein. Das Gericht erlässt einen Zahlungsbefehl über die offenen Raten. Nico meint, der Betrag sei zu hoch, weil er eine Rate schon bezahlt hat.",
   "text": "Was kann Nico gegen den Zahlungsbefehl tun?",
   "optionen": [
    {
     "text": "Binnen vier Wochen ab Zustellung Einspruch erheben.",
     "richtig": true,
     "feedback": "Richtig. Gegen den Zahlungsbefehl kann man Einspruch erheben. Die Frist beträgt vier Wochen ab Zustellung und kann nicht verlängert werden (§ 248 Abs 1 und 2 Zivilprozessordnung [ZPO])."
    },
    {
     "text": "Nichts. Ein Zahlungsbefehl ist immer endgültig.",
     "richtig": false,
     "feedback": "Nein. Gegen den Zahlungsbefehl steht der Einspruch zu (§ 248 Abs 1 Zivilprozessordnung [ZPO])."
    },
    {
     "text": "Erst nach einem Jahr beim Händler widersprechen.",
     "richtig": false,
     "feedback": "Nein. Die Einspruchsfrist beträgt vier Wochen ab Zustellung (§ 248 Abs 2 Zivilprozessordnung [ZPO])."
    }
   ],
   "theorie": "Bei Geldforderungen bis 75 000 € erlässt das Gericht im Mahnverfahren einen Zahlungsbefehl, ohne vorher zu verhandeln (§ 244 Abs 1 Zivilprozessordnung [ZPO]). Wer nicht einverstanden ist, muss binnen vier Wochen ab Zustellung Einspruch erheben (§ 248 Abs 2 ZPO). Dann tritt der Zahlungsbefehl außer Kraft, und das Verfahren geht weiter (§ 249 Abs 1 ZPO).",
   "wiederholung": {
    "frage": "Wie lange hat man Zeit für den Einspruch gegen einen Zahlungsbefehl?",
    "optionen": [
     {
      "text": "Vier Wochen",
      "richtig": true
     },
     {
      "text": "Ein Jahr",
      "richtig": false
     }
    ]
   }
  },
  {
   "abschnitt": "Teil 2 – Vor Gericht",
   "zusatz": "Nico erhebt rechtzeitig Einspruch. Das Gericht verhandelt und kommt zum Ergebnis, dass Nico die offenen Raten schuldet. Es verurteilt ihn zur Zahlung. Das Urteil wird rechtskräftig.",
   "text": "Was bedeutet das rechtskräftige Urteil für den Händler?",
   "hinweis": "Denk daran, was man für eine Pfändung braucht.",
   "optionen": [
    {
     "text": "Er hat jetzt einen Exekutionstitel und kann Exekution beantragen.",
     "richtig": true,
     "feedback": "Richtig. Ein rechtskräftiges Urteil ist ein Exekutionstitel (§ 1 Z 1 Exekutionsordnung [EO]). Auch ein Zahlungsbefehl, gegen den kein Einspruch mehr möglich ist, ist ein Exekutionstitel (§ 1 Z 3 EO)."
    },
    {
     "text": "Er muss Nico noch einmal mahnen, sonst darf er nichts tun.",
     "richtig": false,
     "feedback": "Nein. Mit dem rechtskräftigen Urteil hat er bereits einen Exekutionstitel (§ 1 Exekutionsordnung [EO])."
    },
    {
     "text": "Das Urteil erlaubt nur eine Mahnung, keine Pfändung.",
     "richtig": false,
     "feedback": "Nein. Auf Grund eines Exekutionstitels kann das Gericht die Exekution bewilligen (§ 1 Exekutionsordnung [EO])."
    }
   ],
   "theorie": "Mit dem rechtzeitigen Einspruch tritt der Zahlungsbefehl außer Kraft (§ 249 Abs 1 Zivilprozessordnung [ZPO]). Danach prüft das Gericht die Forderung. Ein rechtskräftiges Urteil ist ein Exekutionstitel (§ 1 Z 1 Exekutionsordnung [EO]).",
   "wiederholung": {
    "frage": "Ist ein rechtskräftiges Urteil ein Exekutionstitel?",
    "optionen": [
     {
      "text": "Ja",
      "richtig": true
     },
     {
      "text": "Nein",
      "richtig": false
     }
    ]
   }
  },
  {
   "abschnitt": "Teil 2 – Vor Gericht",
   "zusatz": "Der Händler beantragt Exekution auf Nicos Gehalt. Nico arbeitet und fürchtet, dass ihm vom Gehalt nichts bleibt.",
   "text": "Darf das ganze Gehalt gepfändet werden?",
   "optionen": [
    {
     "text": "Nein. Ein unpfändbarer Freibetrag, das Existenzminimum, muss Nico bleiben.",
     "richtig": true,
     "feedback": "Richtig. Vom Gehalt bleibt ein unpfändbarer Freibetrag, das Existenzminimum. Nur der darüber liegende Teil darf gepfändet werden (§ 291a Exekutionsordnung [EO])."
    },
    {
     "text": "Ja. Wer Schulden hat, bekommt kein Gehalt mehr ausbezahlt.",
     "richtig": false,
     "feedback": "Nein. Das Existenzminimum ist unpfändbar (§ 291a Exekutionsordnung [EO])."
    },
    {
     "text": "Ja, aber nur im ersten Monat.",
     "richtig": false,
     "feedback": "Nein. Der unpfändbare Freibetrag gilt nicht nur für einen Monat (§ 291a Exekutionsordnung [EO])."
    }
   ],
   "theorie": "Bei der Gehaltspfändung bleibt dem Verpflichteten ein unpfändbarer Freibetrag, das Existenzminimum (§ 291a Exekutionsordnung [EO]). Er hängt unter anderem davon ab, ob der Verpflichtete Unterhalt leistet. Der Teil über einer Höchstgrenze ist zur Gänze pfändbar.",
   "wiederholung": {
    "frage": "Bleibt bei einer Gehaltspfändung ein Existenzminimum?",
    "optionen": [
     {
      "text": "Ja",
      "richtig": true
     },
     {
      "text": "Nein",
      "richtig": false
     }
    ]
   }
  },
  {
   "abschnitt": "Teil 3 – Ein Weg aus den Schulden",
   "zusatz": "Nico hat inzwischen noch weitere Schulden bei anderen Gläubigern. Er kann seine fälligen Zahlungen nicht mehr leisten und betreibt kein Unternehmen.",
   "text": "Welchen Weg kann Nico gehen, wenn er zahlungsunfähig ist?",
   "optionen": [
    {
     "text": "Er kann beim Bezirksgericht ein Schuldenregulierungsverfahren beantragen.",
     "richtig": true,
     "feedback": "Richtig. Wer kein Unternehmen betreibt, beantragt das Schuldenregulierungsverfahren beim zuständigen Bezirksgericht (§ 182 Abs 1 Insolvenzordnung [IO]). Voraussetzung ist Zahlungsunfähigkeit (§ 66 Abs 1 IO). Beim Tilgungsplan tritt er den pfändbaren Teil seines Einkommens für drei Jahre ab; danach kann das Gericht die Restschuldbefreiung aussprechen (§ 199 Abs 2, § 213 Abs 1 IO)."
    },
    {
     "text": "Er kann seine Schulden einfach streichen lassen, ohne etwas zu zahlen.",
     "richtig": false,
     "feedback": "Nein. Eine Restschuldbefreiung gibt es nur unter Bedingungen, zum Beispiel nach einem Tilgungsplan (§§ 199, 213 Insolvenzordnung [IO])."
    },
    {
     "text": "Er muss warten, bis alle Gläubiger freiwillig verzichten.",
     "richtig": false,
     "feedback": "Nein. Das Gesetz sieht für zahlungsunfähige Personen ein gerichtliches Verfahren vor (§ 182 Insolvenzordnung [IO])."
    }
   ],
   "theorie": "Das Insolvenzverfahren setzt Zahlungsunfähigkeit voraus (§ 66 Abs 1 Insolvenzordnung [IO]). Betreibt der Schuldner kein Unternehmen, ist das Bezirksgericht zuständig; das Verfahren heißt Schuldenregulierungsverfahren (§ 182 Abs 1 IO). Beim Tilgungsplan wird der pfändbare Einkommensteil drei Jahre abgetreten (§ 199 Abs 2 IO). Danach kann das Gericht die Restschuldbefreiung aussprechen (§ 213 Abs 1 IO).",
   "wiederholung": {
    "frage": "Wo beantragt eine Person ohne Unternehmen das Schuldenregulierungsverfahren?",
    "optionen": [
     {
      "text": "Beim Bezirksgericht",
      "richtig": true
     },
     {
      "text": "Bei der Polizei",
      "richtig": false
     }
    ]
   }
  }
 ],
 "ergebnis": {
  "art": "Vom Zahlungsbefehl zur Schuldenregulierung",
  "inhalt": "Die Mahnung allein erlaubt keine Pfändung. Nach Einspruch und Urteil hat der Händler einen Exekutionstitel. Bei der Gehaltspfändung bleibt Nico das Existenzminimum. Ist Nico zahlungsunfähig, kann er ein Schuldenregulierungsverfahren beantragen.",
  "begruendung": [
   "Eine Mahnung ist kein Exekutionstitel (§ 1 Exekutionsordnung [EO]).",
   "Gegen den Zahlungsbefehl kann binnen vier Wochen Einspruch erhoben werden (§ 248 Abs 2 Zivilprozessordnung [ZPO]).",
   "Bei der Gehaltspfändung bleibt das Existenzminimum (§ 291a Exekutionsordnung [EO]).",
   "Wer kein Unternehmen betreibt, kann beim Bezirksgericht ein Schuldenregulierungsverfahren beantragen (§ 182 Abs 1 Insolvenzordnung [IO])."
  ]
 },
 "reflexion": {
  "optional": true,
  "titel": "Reflexion (optional, zum Diskutieren)",
  "fragen": [
   "Warum darf ein Gläubiger nicht selbst pfänden, sondern braucht zuerst einen Exekutionstitel?",
   "Ist es fair, dass nach einem Tilgungsplan Restschulden erlassen werden können?"
  ]
 },
 "belohnung": {
  "xp": 50,
  "abzeichen": {
   "name": "Schulden-Lotse",
   "emoji": "📱"
  }
 },
 "abschluss": "Gut gemacht! Von der Mahnung über den Zahlungsbefehl und die Pfändung bis zur Schuldenregulierung gibt es feste Schritte. Das Existenzminimum bleibt geschützt."
};
window.FAELLE = window.FAELLE || [];
window.FAELLE.push(window.FALL15);
