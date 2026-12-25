/* =====================================================================
   KONFIGURATION Lizenz – die EINZIGE Stelle mit der Server-Adresse (Recht Quest).
   Eingebunden von index.html, freischalten.html und lehrkraft.html.
   Ohne Lizenzserver bleibt die Recht Quest frei nutzbar; nur Klassencode und Lehrkraft-Seite brauchen ihn.
   ===================================================================== */
window.RQ_KONFIG = {
  // Lizenzserver (gemeinsam mit dem Buchungstrainer). Muss auch in der Content-Security-Policy der drei Seiten stehen (connect-src).
  lizenzServer: "https://api.profmasar.at/lizenz",
  // Öffentlicher Prüfschlüssel des Lizenzservers (nicht geheim, derselbe wie in konfig.js des Buchungstrainers).
  lizenzSchluessel: "hPIe9Y7wg5qx37fb3G+RdsA+BcdGa4Sx/+KOrFzhvjU=",
  // Kennung dieser App am Lizenzserver. Nicht ändern.
  app: "rq"
};
