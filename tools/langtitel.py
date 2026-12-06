#!/usr/bin/env python3
"""Ergaenzt beim ersten Vorkommen je Text den vollen Gesetzesnamen vor/bei der Abkuerzung.
Muster: "Das Strafgesetzbuch (StGB) bestimmt ..."; in Klammern (Zitaten): "(§ 45 Allgemeines buergerliches Gesetzbuch [ABGB])".
Idempotent. Inhalt bleibt unveraendert, es wird nur der Name eingefuegt."""
import re
LANG = {
 "ABGB":"Allgemeines bürgerliches Gesetzbuch","StGB":"Strafgesetzbuch","FAGG":"Fern- und Auswärtsgeschäfte-Gesetz",
 "ZPO":"Zivilprozessordnung","B-VG":"Bundes-Verfassungsgesetz","VGG":"Verbrauchergewährleistungsgesetz","IO":"Insolvenzordnung",
 "KJBG":"Kinder- und Jugendlichen-Beschäftigungsgesetz","MRG":"Mietrechtsgesetz","AngG":"Angestelltengesetz",
 "ArbVG":"Arbeitsverfassungsgesetz","ASVG":"Allgemeines Sozialversicherungsgesetz","EheG":"Ehegesetz",
 "DHG":"Dienstnehmerhaftpflichtgesetz","AEUV":"Vertrag über die Arbeitsweise der Europäischen Union","EO":"Exekutionsordnung",
 "JN":"Jurisdiktionsnorm","UrhG":"Urheberrechtsgesetz","DSGVO":"Datenschutz-Grundverordnung","UrlG":"Urlaubsgesetz",
 "StPO":"Strafprozessordnung","AVRAG":"Arbeitsvertragsrechts-Anpassungsgesetz","VStG":"Verwaltungsstrafgesetz",
 "VwGVG":"Verwaltungsgerichtsverfahrensgesetz","AZG":"Arbeitszeitgesetz","ECG":"E-Commerce-Gesetz",
 "GBG":"Allgemeines Grundbuchsgesetz","BAG":"Berufsausbildungsgesetz","DSG":"Datenschutzgesetz",
 "StGG":"Staatsgrundgesetz über die allgemeinen Rechte der Staatsbürger","GmbHG":"Gesetz über Gesellschaften mit beschränkter Haftung",
 "JGG":"Jugendgerichtsgesetz","IESG":"Insolvenz-Entgeltsicherungsgesetz","EMRK":"Konvention zum Schutze der Menschenrechte und Grundfreiheiten",
 "VersG":"Versammlungsgesetz","GlBG":"Gleichbehandlungsgesetz",
 "KSE-BVG":"Bundesverfassungsgesetz über Kooperation und Solidarität bei der Entsendung von Einheiten und Einzelpersonen in das Ausland",
 "VerG":"Vereinsgesetz","UVG":"Unterhaltsvorschussgesetz","MaklerG":"Maklergesetz","MSchG":"Mutterschutzgesetz",
 "FLAG":"Familienlastenausgleichsgesetz","AußStrG":"Außerstreitgesetz","AVG":"Allgemeines Verwaltungsverfahrensgesetz",
 "PatVG":"Patientenverfügungs-Gesetz","ASGG":"Arbeits- und Sozialgerichtsgesetz",
 "PersFrG":"Bundesverfassungsgesetz über den Schutz der persönlichen Freiheit","UbG":"Unterbringungsgesetz",
 "B-KJHG":"Bundes-Kinder- und Jugendhilfegesetz","EKHG":"Eisenbahn- und Kraftfahrzeughaftpflichtgesetz","KSchG":"Konsumentenschutzgesetz",
 "MeldeG":"Meldegesetz","AlVG":"Arbeitslosenversicherungsgesetz","BPGG":"Bundespflegegeldgesetz","AKG":"Arbeiterkammergesetz",
 "WKG":"Wirtschaftskammergesetz","ZustG":"Zustellgesetz","StVO":"Straßenverkehrsordnung","ÄrzteG":"Ärztegesetz",
 "AerzteG":"Ärztegesetz","BGBlG":"Bundesgesetzblattgesetz","EPG":"Eingetragene Partnerschaft-Gesetz","GKG":"Gerichtskommissärsgesetz",
}
# Beugung (nur wo ein Artikel davor steht): nom = nach das/die/der (Nom./Akk.), dat = nach dem/im/zum/vom, gen = nach des
ADJ = {"ABGB":("Allgemeine bürgerliche Gesetzbuch","Allgemeinen bürgerlichen Gesetzbuch","Allgemeinen bürgerlichen Gesetzbuchs"),
       "ASVG":("Allgemeine Sozialversicherungsgesetz","Allgemeinen Sozialversicherungsgesetz","Allgemeinen Sozialversicherungsgesetzes"),
       "AVG":("Allgemeine Verwaltungsverfahrensgesetz","Allgemeinen Verwaltungsverfahrensgesetz","Allgemeinen Verwaltungsverfahrensgesetzes"),
       "GBG":("Allgemeine Grundbuchsgesetz","Allgemeinen Grundbuchsgesetz","Allgemeinen Grundbuchsgesetzes")}
GEN = {"ECG":"E-Commerce-Gesetzes","StGB":"Strafgesetzbuchs","B-VG":"Bundes-Verfassungsgesetzes","VGG":"Verbrauchergewährleistungsgesetzes",
       "KSchG":"Konsumentenschutzgesetzes","FAGG":"Fern- und Auswärtsgeschäfte-Gesetzes","AngG":"Angestelltengesetzes","MRG":"Mietrechtsgesetzes",
       "UrhG":"Urheberrechtsgesetzes","DSG":"Datenschutzgesetzes","JGG":"Jugendgerichtsgesetzes","AZG":"Arbeitszeitgesetzes",
       "KSE-BVG":LANG["KSE-BVG"].replace("Bundesverfassungsgesetz","Bundesverfassungsgesetzes",1),
       "KJBG":"Kinder- und Jugendlichen-Beschäftigungsgesetzes","AEUV":"Vertrags über die Arbeitsweise der Europäischen Union","EheG":"Ehegesetzes","BAG":"Berufsausbildungsgesetzes"}
ABK = sorted(LANG, key=len, reverse=True)
RX = re.compile(r"(?<![\wäöüÄÖÜß-])(" + "|".join(map(re.escape, ABK)) + r")(?![\wäöüß-])")
DAT = {"dem","im","zum","vom","beim","am"}
NOM = {"das","die","der","den","dieses","dieser","dieses"}
# EMRK: amtlicher Titel plus gebräuchlicher Kurzname in einer Klammer, keine doppelte Klammer.
# Muster: „Die Konvention zum Schutze der Menschenrechte und Grundfreiheiten (Europäische Menschenrechtskonvention, EMRK)“
# in Zitaten: „(Art 10 Konvention zum Schutze der Menschenrechte und Grundfreiheiten [Europäische Menschenrechtskonvention, EMRK])“
KLAMMER = {"EMRK": "Europäische Menschenrechtskonvention, EMRK"}

def klammer_inner(ab, br):
    return br[0] + KLAMMER.get(ab, ab) + br[1]

def schon_ergaenzt(ab, pre):
    lw = LANG[ab].split()[-1][-6:]
    if re.search(re.escape(lw) + r"(s|es)? ?[\(\[]$", pre, re.I):
        return True
    if ab in KLAMMER and re.search(re.escape(LANG[ab]) + r"(s|es)? ?[\(\[][^)\]]*$", pre, re.I):
        return True
    return False

def migrate(t):
    """Alte Langtitel aus der ersten Vorschau auf die korrigierten Formen bringen."""
    if not isinstance(t, str):
        return t
    t = t.replace("Gerichtsgebührengesetz", "Gerichtskommissärsgesetz")
    t = t.replace("Europäische Menschenrechtskonvention (EMRK)",
                  "Konvention zum Schutze der Menschenrechte und Grundfreiheiten (Europäische Menschenrechtskonvention, EMRK)")
    t = t.replace("Europäische Menschenrechtskonvention [EMRK]",
                  "Konvention zum Schutze der Menschenrechte und Grundfreiheiten [Europäische Menschenrechtskonvention, EMRK]")
    return t

def name_for(ab, prev):
    p = prev.lower()
    if p == "des":
        return GEN.get(ab) or (_ for _ in ()).throw(ValueError("Genitiv fehlt: " + ab))
    if ab in ADJ:
        if p in DAT: return ADJ[ab][1]
        if p in NOM: return ADJ[ab][0]
    return LANG[ab]

def depth(t, i):
    return t[:i].count("(") - t[:i].count(")") + t[:i].count("[") - t[:i].count("]")

def expand(t, log=None):
    if not isinstance(t, str): return t
    t = migrate(t)
    done = set(); out = []; last = 0
    for m in RX.finditer(t):
        ab = m.group(1)
        key = "AerzteG" if ab == "ÄrzteG" else ab
        if key in done: continue
        done.add(key)
        pre = t[:m.start()]
        if schon_ergaenzt(ab, pre):
            continue
        toks = re.split(r"[\s\u00a0]+", pre.rstrip())
        prev = toks[-1] if toks and toks[0] != "" or len(toks) > 1 else ""
        nm = name_for(ab, prev)
        br = ("[", "]") if (depth(t, m.start()) > 0 or re.match(r"\s*\(", t[m.end():])) else ("(", ")")
        out.append(t[last:m.start()]); out.append(nm + " " + klammer_inner(ab, br)); last = m.end()
        if log is not None: log.append((ab, prev, t[max(0,m.start()-30):m.end()+15]))
    out.append(t[last:])
    return "".join(out)

def expand_list(lst):
    """Liste (Quellen): erstes Vorkommen je Gesetz ueber die ganze Liste, nie in Klammern."""
    done = set(); res = []
    for t in lst:
        if isinstance(t, str): t = migrate(t)
        if not isinstance(t, str): res.append(t); continue
        ms = [m for m in RX.finditer(t)]
        new = t; off = 0
        for m in ms:
            ab = m.group(1); key = "AerzteG" if ab == "ÄrzteG" else ab
            if key in done: continue
            done.add(key)
            pre = t[:m.start()]
            if re.search(r"[\(\[]$", pre) or schon_ergaenzt(ab, pre): continue
            nm = name_for(ab, "")
            br = ("[", "]") if "(" in t[m.end():] else ("(", ")")
            ins = nm + " " + klammer_inner(ab, br)
            new = new[:m.start()+off] + ins + new[m.end()+off:]
            off += len(ins) - (m.end() - m.start())
        res.append(new)
    return res
