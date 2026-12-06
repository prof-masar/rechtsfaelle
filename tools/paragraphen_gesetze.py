#!/usr/bin/env python3
"""Gesetze für das Paragraphen-Popup: Kürzel, voller Name, Namensformen (wie in langtitel.py), Quelle.
RIS: Gesetzesnummer (Bundesrecht konsolidiert). EU: CELEX-Nummer (EUR-Lex, Deutsch)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from langtitel import LANG, ADJ, GEN
EXTRA = {"GewO": "Gewerbeordnung 1994", "UGB": "Unternehmensgesetzbuch", "FSG": "Führerscheingesetz",
         "KHVG": "Kraftfahrzeug-Haftpflichtversicherungsgesetz 1994", "EFZG": "Entgeltfortzahlungsgesetz",
         "EUV": "Vertrag über die Europäische Union", "UN-Charta": "Satzung der Vereinten Nationen"}
# Gesetzesnummern (RIS, Bundesrecht konsolidiert), ermittelt am 6.12.2026 über die RIS-Suche (Titel + Abkürzung geprüft)
GESNR = {"StGB":"10002296","StPO":"10002326","ABGB":"10001622","AußStrG":"20003047","JN":"10001697","B-VG":"10000138",
 "StGG":"10000006","EMRK":"10000308","FAGG":"20008847","VGG":"20011654","KSchG":"10002462","MRG":"10002531","ASVG":"10008147",
 "AZG":"10008238","AVRAG":"10008872","EFZG":"10008308","UrlG":"10008376","AngG":"10008069","StVO":"10011336","KHVG":"10012323",
 "JGG":"10002825","FSG":"10012723","GewO":"10007517","UGB":"10001702","GmbHG":"10001720","ECG":"20001703","VStG":"10005770",
 "BGBlG":"20002988","UN-Charta":"10000276","GlBG":"20003395","KSE-BVG":"10001504","VersG":"10000249","PersFrG":"10000950",
 "KJBG":"10008632","PatVG":"20004723","UbG":"10002936","VerG":"20001917","UVG":"10002710","EheG":"10001871","EPG":"20006586",
 "B-KJHG":"20008375","GKG":"10002173","GBG":"10001941","ZPO":"10001699","MaklerG":"10003415","DHG":"10008209","UrhG":"10001848",
 "EKHG":"10001981","ASGG":"10000813","EO":"10001700","IESG":"10008418","IO":"10001736","ArbVG":"10008329","MSchG":"10008464",
 "BAG":"10006276","AerzteG":"10011138","ÄrzteG":"10011138","MeldeG":"10005799","AlVG":"10008407","BPGG":"10008859","AVG":"10005768",
 "VwGVG":"20008255","AKG":"10008787","WKG":"10007962","FLAG":"10008220","ZustG":"10005522","DSG":"10001597"}
EU = {"DSGVO": "32016R0679", "AEUV": "12016E/TXT", "EUV": "12016M/TXT"}
def gesetze():
    g = {}
    for ab, nm in list(LANG.items()) + list(EXTRA.items()):
        f = {nm}
        if ab in ADJ: f.update(ADJ[ab])
        if ab in GEN: f.add(GEN[ab])
        if ab == "EMRK": f.add("Konvention zum Schutze der Menschenrechte und Grundfreiheiten")
        g[ab] = {"name": nm, "formen": sorted(f)}
    return g
if __name__ == "__main__":
    import json; print(json.dumps(gesetze(), ensure_ascii=False, indent=1))
