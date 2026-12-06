/* Fall 9 unverändert aus recht_fall9.json (Inhalt nach JUSTIZIA Akte 04 „Herr G. und die Kaution“) */
window.FALL9 = {
 "id": "recht-fall9-kaution",
 "fach": "Recht",
 "gebiet": "Privatrecht im Alltag",
 "klasse": "Mietrecht",
 "titel": "Herr G. und die Kaution",
 "text_pro_schritt": true,
 "quelle_justizia": "Akte 04 „Herr G. und die Kaution“",
 "vorab_hinweis": "Fiktiver Lernfall. Personen und Geschehen sind erfunden. Es gilt österreichisches Recht.",
 "einleitung": "Leyla hat eine Altbauwohnung in Wien gemietet. Das Mietrechtsgesetz gilt voll. Der Vermieter, Herr G., kommt am Sonntag ohne Ankündigung mit seinem Schlüssel in die Wohnung. Nach einem Jahr zieht Leyla aus. Herr G. will die Kaution behalten, weil die Wände „nicht mehr ganz weiß“ sind.",
 "figur": {
  "name": "Justizia",
  "rolle": "Rechtsberatung",
  "emoji": "⚖️",
  "farbe": "#2f4f7f"
 },
 "stand": "2026-11-24",
 "rechtsstand": "November 2026",
 "hauptnormen": [
  "§ 8 Abs 2 Mietrechtsgesetz (MRG)",
  "§ 16b MRG",
  "§ 1111 Allgemeines bürgerliches Gesetzbuch (ABGB)",
  "§ 37 MRG"
 ],
 "quellen": [
  "§ 19 Allgemeines bürgerliches Gesetzbuch [ABGB] (keine eigenmächtige Selbsthilfe)",
  "§ 339 ABGB (Besitzschutz)",
  "§ 354 ABGB (Eigentum)",
  "§ 431 ABGB (Eintragung im Grundbuch)",
  "§ 879 ABGB (Sittenwidrigkeit)",
  "§ 1090 ABGB (Bestandvertrag)",
  "§ 1109 ABGB (Rückstellung)",
  "§ 1111 ABGB (Haftung für Beschädigung, nicht für gewöhnliche Abnützung)",
  "§ 8 Abs 2 Mietrechtsgesetz [MRG] (Betreten der Wohnung)",
  "§ 16b Abs 2 MRG (Rückzahlung der Kaution)",
  "§ 37 Abs 1 Z 8b MRG (Kaution im wohnrechtlichen Verfahren)",
  "§§ 39, 40 MRG (Schlichtungsstelle, Anrufung des Gerichts)"
 ],
 "schritte": [
  {
   "abschnitt": "Teil 1 – Der Fall",
   "zusatz": "Leyla fragt: „Gehört die Wohnung jetzt mir, solange ich hier wohne?“",
   "text": "Was stimmt?",
   "optionen": [
    {
     "text": "Nein. Herr G. bleibt Eigentümer. Leyla darf die Wohnung als Mieterin benutzen.",
     "richtig": true,
     "feedback": "Richtig. Eigentum und Miete sind verschieden. Aus dem Mietvertrag hat Leyla das Recht, die Wohnung zu benutzen (§ 1090 Allgemeines bürgerliches Gesetzbuch [ABGB])."
    },
    {
     "text": "Ja. Wer drin wohnt, ist Eigentümerin.",
     "richtig": false,
     "feedback": "Nein. Wohnen macht nicht zur Eigentümerin. Wer eine Wohnung oder ein Haus besitzt, steht im Grundbuch."
    },
    {
     "text": "Ja, nach einem Jahr Miete.",
     "richtig": false,
     "feedback": "Nein. Miete macht nie zur Eigentümerin. Dafür braucht es zum Beispiel einen Kauf und die Eintragung im Grundbuch."
    }
   ],
   "theorie": "Eigentum ist das Recht, mit einer Sache nach Belieben zu verfahren (§ 354 Allgemeines bürgerliches Gesetzbuch [ABGB]). Bei Wohnungen und Häusern erwirbt man Eigentum erst mit der Eintragung im Grundbuch (§ 431 ABGB). Wer mietet, bekommt das Recht, die Sache gegen Mietzins zu benutzen (§ 1090 ABGB). Diese Nutzung ist rechtlich geschützt, auch gegen den Eigentümer.",
   "wiederholung": {
    "frage": "Wer steht im Grundbuch als Eigentümer?",
    "optionen": [
     {
      "text": "Herr G.",
      "richtig": true
     },
     {
      "text": "Leyla",
      "richtig": false
     }
    ]
   }
  },
  {
   "abschnitt": "Teil 1 – Der Fall",
   "zusatz": "Sonntag, 9 Uhr: Herr G. steht ohne Ankündigung in der Küche seiner Mieterin Leyla. Er will „nur kontrollieren“. Es gibt keinen Notfall.",
   "text": "Darf er das?",
   "hinweis": "Ist eine Kontrolle ohne Anlass ein wichtiger Grund?",
   "optionen": [
    {
     "text": "Nein. Er darf nur aus wichtigem Grund in die Wohnung und muss den Besuch grundsätzlich vorher ankündigen.",
     "richtig": true,
     "feedback": "Richtig. Er darf nur aus wichtigem Grund in die Wohnung und muss auf Leylas Interessen Rücksicht nehmen, also den Besuch grundsätzlich vorher ankündigen (§ 8 Abs 2 Mietrechtsgesetz [MRG])."
    },
    {
     "text": "Ja. Er ist ja der Eigentümer.",
     "richtig": false,
     "feedback": "Nein. Wer vermietet, überlässt die Wohnung zur Nutzung. Eigentum erlaubt kein Betreten nach Lust und Laune."
    },
    {
     "text": "Ja, aber nur am Wochenende.",
     "richtig": false,
     "feedback": "Nein. Der Wochentag spielt keine Rolle. Es braucht einen wichtigen Grund und eine Ankündigung."
    }
   ],
   "theorie": "Nach § 8 Abs 2 Mietrechtsgesetz (MRG) muss die Mieterin das Betreten der Wohnung nur aus wichtigen Gründen erlauben, etwa für notwendige Arbeiten oder um die Wohnung Kauf- oder Mietinteressierten zu zeigen. Der Vermieter muss dabei auf die Interessen der Mieterin Rücksicht nehmen, also den Besuch grundsätzlich vorher ankündigen. Gegen eigenmächtige Eingriffe schützt der Besitzschutz (§ 339 Allgemeines bürgerliches Gesetzbuch [ABGB]), zum Beispiel mit einer Besitzstörungsklage.",
   "wiederholung": {
    "frage": "Wann darf der Vermieter in die Wohnung?",
    "optionen": [
     {
      "text": "Aus wichtigem Grund, grundsätzlich nach Ankündigung",
      "richtig": true
     },
     {
      "text": "Wann immer er will",
      "richtig": false
     }
    ]
   }
  },
  {
   "abschnitt": "Teil 2 – Weiterdenken",
   "zusatz": "Beim Einzug hat Leyla drei Monatsmieten Kaution bezahlt. Jetzt zieht sie aus.",
   "text": "Was muss Herr G. mit der Kaution machen?",
   "optionen": [
    {
     "text": "Er muss sie samt Zinsen zurückzahlen, abzüglich berechtigter Forderungen.",
     "richtig": true,
     "feedback": "Richtig. Die Kaution ist verzinst anzulegen und nach dem Ende unverzüglich samt Zinsen zurückzuzahlen (§ 16b Abs 2 Mietrechtsgesetz [MRG])."
    },
    {
     "text": "Er darf sie behalten. Das ist seine Sicherheit für immer.",
     "richtig": false,
     "feedback": "Nein. Die Kaution sichert nur echte Forderungen aus dem Mietverhältnis. Sonst muss er sie zurückzahlen."
    },
    {
     "text": "Er muss nur die Hälfte zurückgeben.",
     "richtig": false,
     "feedback": "Nein. Eine solche Regel gibt es nicht. Abziehen darf er nur, was er wirklich fordern kann."
    }
   ],
   "theorie": "Die Kaution sichert offene Forderungen des Vermieters, zum Beispiel fehlende Miete oder echte Schäden. Der Vermieter muss sie getrennt und verzinst anlegen. Nach dem Ende der Miete muss er sie unverzüglich samt Zinsen zurückzahlen, soweit er keine berechtigten Forderungen hat (§ 16b Abs 2 Mietrechtsgesetz [MRG]). Die Höhe ist gesetzlich nicht geregelt; üblich sind drei Monatsmieten; eine unangemessen hohe Kaution kann sittenwidrig sein (§ 879 Allgemeines bürgerliches Gesetzbuch [ABGB]).",
   "wiederholung": {
    "frage": "Was bekommt Leyla zur Kaution dazu zurück?",
    "optionen": [
     {
      "text": "Die Zinsen",
      "richtig": true
     },
     {
      "text": "Nichts",
      "richtig": false
     }
    ]
   }
  },
  {
   "abschnitt": "Teil 2 – Weiterdenken",
   "zusatz": "Herr G. sagt: „Die Wände sind nicht mehr ganz weiß. Ich behalte die Kaution.“ Leyla hat ganz normal gewohnt, ohne Schäden.",
   "text": "Darf er dafür etwas abziehen?",
   "optionen": [
    {
     "text": "Nein. Normale Abnützung durch Wohnen muss Leyla nicht ersetzen.",
     "richtig": true,
     "feedback": "Richtig. Die Mieterin haftet nur für Beschädigung oder Missbrauch, nicht für gewöhnliche Abnützung (§ 1111 Allgemeines bürgerliches Gesetzbuch [ABGB])."
    },
    {
     "text": "Ja. Die Wohnung muss wie neu sein.",
     "richtig": false,
     "feedback": "Nein. Wohnen hinterlässt Spuren. Gewöhnliche Abnützung ist mit der Miete schon abgegolten."
    },
    {
     "text": "Ja, sogar die ganze Kaution.",
     "richtig": false,
     "feedback": "Nein. Für normale Abnützung darf er gar nichts abziehen, schon gar nicht die ganze Kaution."
    }
   ],
   "theorie": "Am Ende gibt die Mieterin die Wohnung zurück (§ 1109 Allgemeines bürgerliches Gesetzbuch [ABGB]). Sie haftet nur für Beschädigung oder Missbrauch, nicht für gewöhnliche Abnützung (§ 1111 ABGB). Gewöhnliche Abnützung sind zum Beispiel leicht vergilbte Wände oder Gebrauchsspuren am Boden. Ein Übergabeprotokoll mit Fotos hilft beim Beweis.",
   "wiederholung": {
    "frage": "Muss Leyla gewöhnliche Abnützung ersetzen?",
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
   "abschnitt": "Teil 2 – Weiterdenken",
   "zusatz": "Leyla hat eine Mietwohnung in Wien gehabt; das Mietrechtsgesetz gilt voll. Herr G. zahlt die Kaution trotzdem nicht zurück.",
   "text": "Was kann sie tun?",
   "optionen": [
    {
     "text": "Einen Antrag bei der Schlichtungsstelle stellen, danach kann sie zum Bezirksgericht",
     "richtig": true,
     "feedback": "Richtig. Sie stellt einen Antrag bei der Schlichtungsstelle; in Wien muss sie zuerst dorthin. Danach kann sie die Sache zum Bezirksgericht bringen (§ 37 Abs 1 Z 8b, §§ 39, 40 Mietrechtsgesetz [MRG])."
    },
    {
     "text": "Sofort beim Bezirksgericht klagen",
     "richtig": false,
     "feedback": "Nicht in Wien. Dort gibt es eine Schlichtungsstelle, und Leyla muss zuerst dorthin (§ 39 Mietrechtsgesetz [MRG])."
    },
    {
     "text": "Selbst Möbel von Herrn G. mitnehmen, bis er zahlt",
     "richtig": false,
     "feedback": "Nein. Eigenmächtige Selbsthilfe ist verboten (§ 19 Allgemeines bürgerliches Gesetzbuch [ABGB]). Rechte setzt man über Behörden und Gerichte durch."
    },
    {
     "text": "Nichts. Gegen Vermieter kann man nichts machen.",
     "richtig": false,
     "feedback": "Nein. Auch Vermieter müssen sich an das Gesetz halten. Leyla kann ihr Geld einfordern."
    }
   ],
   "theorie": "Wer sich im Recht fühlt, muss sich an Behörden oder Gerichte wenden. Eigenmächtige Selbsthilfe ist grundsätzlich verboten (§ 19 Allgemeines bürgerliches Gesetzbuch [ABGB]). Über die Rückzahlung der Kaution wird im wohnrechtlichen Verfahren entschieden (§ 37 Abs 1 Z 8b Mietrechtsgesetz [MRG]). Gibt es in der Gemeinde eine Schlichtungsstelle, wie in Wien, muss der Antrag zuerst dort gestellt werden (§ 39 MRG). Ist man mit der Entscheidung nicht einverstanden, kann man die Sache zum Bezirksgericht bringen (§ 40 MRG). Beraten können zum Beispiel Mieterorganisationen oder die Arbeiterkammer.",
   "wiederholung": {
    "frage": "Wohin muss Leyla in Wien zuerst?",
    "optionen": [
     {
      "text": "Zur Schlichtungsstelle",
      "richtig": true
     },
     {
      "text": "Gleich zum Bezirksgericht",
      "richtig": false
     }
    ]
   }
  }
 ],
 "ergebnis": {
  "art": "Kaution samt Zinsen zurück",
  "inhalt": "Herr G. muss Leyla die drei Monatsmieten samt Zinsen zurückzahlen. Für normale Abnützung darf er nichts abziehen.",
  "begruendung": [
   "Herr G. ist Eigentümer, Leyla war berechtigte Mieterin (§ 354, § 1090 Allgemeines bürgerliches Gesetzbuch [ABGB]).",
   "Ohne wichtigen Grund durfte er die Wohnung nicht betreten, und er hätte den Besuch grundsätzlich ankündigen müssen (§ 8 Abs 2 Mietrechtsgesetz [MRG]).",
   "Die Kaution ist unverzüglich samt Zinsen zurückzuzahlen, für gewöhnliche Abnützung haftet Leyla nicht (§ 16b Abs 2 Mietrechtsgesetz [MRG], § 1111 Allgemeines bürgerliches Gesetzbuch [ABGB])."
  ]
 },
 "reflexion": {
  "optional": true,
  "titel": "Reflexion (optional, zum Diskutieren)",
  "fragen": [
   "Was würdest du beim Einzug in deine erste Wohnung dokumentieren, damit es beim Auszug keinen Streit gibt?",
   "Warum verbietet das Recht die eigenmächtige Selbsthilfe, auch wenn man im Recht ist?"
  ]
 },
 "belohnung": {
  "xp": 50,
  "abzeichen": {
   "name": "Mietrecht-Profi",
   "emoji": "🔑"
  }
 },
 "abschluss": "Sehr gut! Der Vermieter bleibt Eigentümer, aber die Wohnung ist dein geschützter Bereich. Und die Kaution kommt samt Zinsen zurück, wenn du normal gewohnt hast."
};
window.FAELLE = window.FAELLE || [];
window.FAELLE.push(window.FALL9);
