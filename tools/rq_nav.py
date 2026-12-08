"""Navigation in der Recht Quest nach Gliederung: Startseite (Bereiche) -> Bereichsseite (Themen) -> Themenseite (Fälle).
Bereiche mit nur einem Thema zeigen die Fälle direkt."""
import json

PFAD_JS = """id => {
  const G = window.RQ_GLIEDERUNG, K = window.KURZFAELLE || [], M = window.MUSTERFAELLE || [], F = window.FAELLE || [], BS = window.BAUSTEINE || [];
  let code = null;
  const k = K.find(f => f.id === id); if (k) code = k.kennung;
  const m = M.find(f => f.id === id); if (m) code = m.kennung;
  const f = F.find(f => f.id === id); if (f) code = 'F' + /^recht-fall(\\d+)-/.exec(f.id)[1];
  for (let bi = 0; bi < G.bereiche.length; bi++) {
    const b = G.bereiche[bi];
    for (const t of b.themen) if (t.faelle.includes(code)) return [bi + 1, t.name, b.themen.length, code];
  }
  return null;
}"""


def pfad(pg, fid):
    p = pg.evaluate(PFAD_JS, fid)
    assert p, "Fall nicht in der Gliederung: " + fid
    return p


def oeffne_bereich(pg, nr):
    pg.locator("button.g-card[aria-label^='Bereich %d:']" % nr).click()
    pg.wait_for_timeout(120)


def oeffne_thema(pg, name):
    pg.locator("button.g-card[aria-label^=%s]" % json.dumps("Thema: " + name + ",", ensure_ascii=False)).click()
    pg.wait_for_timeout(120)


def zur_liste(pg, fid):
    """Von der Startseite zur Liste, in der der Fall steht (Themenseite oder Bereichsseite)."""
    b, t, n, _ = pfad(pg, fid)
    assert pg.locator("button.g-card[aria-label^='Bereich ']").count() == 7, "nicht auf der Startseite"
    oeffne_bereich(pg, b)
    if n > 1:
        oeffne_thema(pg, t)
    return b, t, n


def oeffne_fall(pg, fid):
    """Von der Startseite aus einen Fall starten."""
    r = zur_liste(pg, fid)
    pg.locator("[data-fall=%s]" % json.dumps(fid)).click()
    pg.wait_for_timeout(200)
    return r


def id_zu_titel(pg, titel_teil):
    fid = pg.evaluate("""t => { const all = [].concat(window.MUSTERFAELLE || [], window.KURZFAELLE || [], window.FAELLE || [])
        .filter(f => !(window.RQ_GLIEDERUNG.entfallen || []).includes(f.kennung));
      const f = all.find(f => f.titel === t) || all.find(f => f.titel.includes(t)); return f ? f.id : null; }""", titel_teil)
    assert fid, "kein Fall mit Titel " + titel_teil
    return fid


def oeffne_fall_titel(pg, titel_teil):
    return oeffne_fall(pg, id_zu_titel(pg, titel_teil))


def zur_startseite(pg, max_klicks=6):
    """Ohne Neuladen über die Zurück-Knöpfe der App zur Startseite (Serien/Meldungen bleiben erhalten)."""
    import re
    rx = re.compile(r"^\s*(← .+|Zum Thema|Zum Bereich)\s*$")
    for _ in range(max_klicks):
        if pg.locator("button.g-card[aria-label^='Bereich ']").count() == 7:
            return True
        btn = pg.locator("button:visible").filter(has_text=rx)
        if not btn.count():
            return False
        btn.first.click()
        pg.wait_for_timeout(150)
    return pg.locator("button.g-card[aria-label^='Bereich ']").count() == 7
