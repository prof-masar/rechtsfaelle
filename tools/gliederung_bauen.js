// Erzeugt quest/gliederung.js (Bereiche → Themen → Fälle) aus der Themenzuordnung. Aufruf: node tools/gliederung_bauen.js
// Liest nur die Falldaten, ändert keine Falltexte.
const fs=require('fs'),path=require('path'),Q=path.join(__dirname,'..','quest')+'/';
global.window={};
eval(fs.readFileSync(Q+'kurzfaelle.js','utf8'));eval(fs.readFileSync(Q+'muster.js','utf8'));
const K=window.KURZFAELLE, M=window.MUSTERFAELLE;
const lang={};for(let i=1;i<=14;i++){const f=JSON.parse(fs.readFileSync(Q+'recht_fall'+i+'.json'));lang[i]={id:f.id,titel:f.titel,schritte:f.schritte.length,xp:f.belohnung.xp,badge:f.belohnung.abzeichen&&f.belohnung.abzeichen.emoji,bild:''};}
const DUP=['4.1','12.1']; // Kurzfälle, die zugunsten der Musterfälle M1/M3 entfallen
const used=new Set(), pool={};
K.forEach(f=>{if(!DUP.includes(f.kennung))pool[f.kennung]=f;});
const pk=f=>({id:f.id,k:f.kennung,t:f.titel,s:f.stufe,xp:f.belohnung.xp});
function grab(code){
  if(used.has(code))throw new Error('doppelt: '+code);used.add(code);
  if(code[0]==='F'){const n=+code.slice(1);return{gross:Object.assign({typ:'Großer Fall',n,k:code},lang[n])};}
  if(code[0]==='M'){const m=M[+code.slice(1)-1];return{gross:{typ:'Musterfall',id:m.id,k:code,titel:m.titel,schritte:m.schritte.length,xp:m.belohnung.xp,bild:''}};}
  const f=pool[code];if(!f)throw new Error('unbekannt: '+code);return{kurz:pk(f)};
}
const kn=(a)=>parseFloat(a.k.split('.')[1]);
const thema=(name,sub,bild,codes)=>{const g=[],k=[];codes.forEach(c=>{const r=grab(c);if(r.gross)g.push(r.gross);else k.push(r.kurz);});
  k.sort((a,b)=>a.s-b.s||(parseInt(a.k)-parseInt(b.k))||kn(a)-kn(b));return{name,sub,bild,gross:g,kurz:k,codes};};
const R=(p,a,b)=>{const o=[];for(let i=a;i<=b;i++)o.push(p+'.'+i);return o;};
const kb=n=>'bilder/kapitel_'+String(n).padStart(2,'0')+'.webp', fb=n=>n===1?'bilder/fall1_lokal.jpg':'bilder/fall'+n+'_szene.jpg';

const B=[
 {name:'Recht und Staat',zeile:'Rechtsordnung, Verfassung, EU und UNO',bild:kb(2),themen:[
  thema('Gesetze und Rechtsordnung','Geltung, Kundmachung, Stufenbau',kb(1),R('1',1,6)),
  thema('Verfassung und Grundrechte','Bund und Länder, Grundrechte, Gleichbehandlung',fb(7),['F7','2.2','2.3','2.8','2.15','2.16','2.17']),
  thema('Europäische Union','Grundfreiheiten, Verordnung und Richtlinie',fb(14),['F14','2.4','2.5','2.6','2.9','2.10','2.18']),
  thema('UNO und Menschenrechte','Sicherheitsrat, Völkerrecht, EMRK',kb(2),['1.7','2.1','2.7','2.11','2.12','2.13','2.14'])]},
 {name:'Person, Familie, Erbe',zeile:'Geschäftsfähigkeit, Familie, Ehe, Erbrecht',bild:kb(4),themen:[
  thema('Rechts- und Handlungsfähigkeit','Minderjährige, Vereine, GmbH, Volljährigkeit',fb(6),['F6','3.3','3.4','3.5','3.8','3.9','3.11','3.12']),
  thema('Vertretung und Vorsorge','Erwachsenenvertretung, Vollmacht, Patientenverfügung',kb(3),['3.1','3.2','3.6','3.7','3.10']),
  thema('Eltern und Kinder','Abstammung, Obsorge, Kontaktrecht, Adoption',fb(5),['F5','4.5','4.6','4.11','4.12','4.13','4.14','4.15','4.22']),
  thema('Unterhalt und Kindeswohl','Unterhalt, Gewaltverbot, Kinder- und Jugendhilfe',kb(4),['4.3','4.4','4.7','4.18','4.21']),
  thema('Ehe, Partnerschaft und Scheidung','Verlobung, Eheschließung, Ehewirkungen, Scheidung','bilder/faelle/rq-M1_s1.webp',['M1','4.2','4.8','4.9','4.10','4.16','4.17','4.19','4.20','4.23']),
  thema('Testament und Pflichtteil','Letzter Wille, Form, Enterbung, Pflichtteil',kb(5),['5.1','5.2','5.3','5.4','5.7','5.9','5.10']),
  thema('Gesetzliche Erbfolge und Verlassenschaft','Erbantritt, Schulden, Einantwortung',fb(13),['F13','5.5','5.6','5.8','5.11','5.12'])]},
 {name:'Eigentum und Verträge',zeile:'Eigentum, Verträge, Kauf, Miete, Schadenersatz',bild:kb(6),themen:[
  thema('Eigentum und Besitz','Pfand, Fund, Grundbuch',kb(6),R('6',1,11)),
  thema('Verträge','Angebot, Annahme, Form, Bürgschaft',kb(5),['7.5','7.6','7.7','7.8','7.19','7.23','7.32']),
  thema('Kauf und Gewährleistung','Mangel, Gewährleistung, Verzug','bilder/faelle/rq-M2_s1.webp',['M2','F8','7.20','7.21','7.22','7.33','7.34']),
  thema('Online-Kauf und Haustür','Rücktritt, Widerruf, Informationspflichten',fb(8),['7.9','7.10','7.24','7.25','7.35','7.36']),
  thema('Miete','Mietvertrag, Kaution, Kündigung',fb(9),['F9','7.3','7.4','7.16','7.17','7.18','7.31']),
  thema('Schadenersatz','Verschulden, Beweis, Verjährung',fb(11),['F11','7.2','7.13','7.14','7.15','7.26','7.28','7.29','7.30']),
  thema('Haftung','Tiere, Wege, Fahrzeuge',kb(7),['7.1','7.11','7.12','7.27','7.37'])]},
 {name:'Verfahren und Schulden',zeile:'Zivilverfahren, Exekution, Insolvenz',bild:kb(10),themen:[
  thema('Zivilprozess','Klage, Verhandlung, Kosten, Verfahrenshilfe',kb(9),['9.1','9.2','9.3','9.6','9.15']),
  thema('Zuständigkeit und Rechtsmittel','Gerichtsstand, Streitwert, Berufung, Revision',kb(8),['9.7','9.8','9.10','9.13','9.14','9.16']),
  thema('Exekution','Zahlungsbefehl, Pfändung, Existenzminimum',kb(12),['9.4','9.5','9.9','9.11','9.12']),
  thema('Insolvenz und Schulden','Konkurs, Schuldenregulierung, Sanierung',kb(10),R('10',1,8))]},
 {name:'Arbeit und Soziales',zeile:'Arbeitsrecht, Praktikum, Sozialrecht, Behörden',bild:kb(11),themen:[
  thema('Arbeitsvertrag und Kündigung','Dienstzettel, Probezeit, Entlassung, Kündigung',kb(11),['F10','11.4','11.5','11.6','11.7','11.12','11.15','11.17','11.18']),
  thema('Arbeitszeit, Urlaub und Krankenstand','Überstunden, Urlaub, Krankenstand, Mutterschutz',fb(10),['11.8','11.9','11.13','11.14','11.16','11.19']),
  thema('Kollektivvertrag, Betriebsrat und Kammern','Sozialpartner, Mitbestimmung, AK und WK',kb(7),['11.2','11.3','11.10','11.11','12.9','13.11','13.12']),
  thema('Praktikum: Arbeitszeit und Jugendschutz','Pausen, Nachtruhe, Sonntag, Jugendliche',kb(12),['12.2','12.3','12.4','12.5','12.10','12.11','12.12','12.13','12.17']),
  thema('Praktikum: Zeugnis und Haftung','Entgelt, Dienstzeugnis, Schaden im Betrieb','bilder/faelle/rq-M3_s1.webp',['M3','12.6','12.14','12.15','12.16','12.18']),
  thema('Sozialversicherung und Leistungen','Unfall, Arbeitslosigkeit, Pflegegeld, Beihilfe',kb(13),['11.1','12.7','12.8','13.1','13.4','13.6','13.7','13.8','13.13']),
  thema('Gesundheit, Behörden und Gewerbe','Patientenrechte, Bescheid, Strafverfügung, Gewerbe',fb(12),['F12','13.2','13.3','13.5','13.9','13.10','13.14'])]},
 {name:'Strafrecht',zeile:'Straftaten, Strafverfahren, Strafen',bild:kb(9),themen:[
  thema('Straftaten gegen Person','Tötung, Körperverletzung, Hilfeleistung, Cybermobbing',fb(1),['F1','8.3','8.5','8.6','8.14']),
  thema('Diebstahl, Betrug und Sachbeschädigung','Eigentum, Vermögen, Urkunden',fb(3),['F2','F3','F4','8.2','8.7','8.15']),
  thema('Schuld und Rechtfertigung','Notwehr, Notstand, Fahrlässigkeit, Beteiligung',fb(4),['8.1','8.4','8.9','8.10']),
  thema('Strafen, Verfahren und Jugend','Geldstrafe, bedingte Strafe, Diversion, Rechtsmittel',kb(9),['8.8','8.11','8.12','8.13','8.16','8.17'])]},
 {name:'Recht im Internet',zeile:'Datenschutz, Urheberrecht, Online-Shop',bild:kb(14),themen:[
  thema('Recht im Internet','Datenschutz, Urheberrecht, Impressum',kb(14),R('14',1,9))]}
];
// Prüfung: jeder Fall genau einmal
const alle=Object.keys(pool).concat(['F1','F2','F3','F4','F5','F6','F7','F8','F9','F10','F11','F12','F13','F14','M1','M2','M3']);
const fehlt=alle.filter(c=>!used.has(c));if(fehlt.length)throw new Error('nicht zugeordnet: '+fehlt.join(','));
B.forEach(b=>{b.n=b.themen.reduce((s,t)=>s+t.gross.length+t.kurz.length,0);
  // Bilder je Bereich eindeutig?
  const im=b.themen.map(t=>t.bild);if(new Set(im).size!==im.length)console.log('Bild doppelt in',b.name,im);});
// Bilder prüfen
B.forEach(b=>{[b.bild].concat(b.themen.map(t=>t.bild)).forEach(p=>{if(!fs.existsSync(Q+p))throw new Error('Bild fehlt: '+p);});});
const out={entfallen:DUP,bereiche:B.map(b=>({name:b.name,zeile:b.zeile,bild:b.bild,themen:b.themen.map(t=>({name:t.name,sub:t.sub,bild:t.bild,faelle:t.gross.map(g=>g.k).concat(t.kurz.map(x=>x.k))}))}))};
fs.writeFileSync(Q+'gliederung.js','/* Automatisch erzeugt von tools/gliederung_bauen.js. Nicht von Hand ändern.\n   Gliederung der Startseite: Bereiche → Themen → Fälle (Kennungen: n.m Kurzfall, Fn langer Fall, Mn Musterfall). */\nwindow.RQ_GLIEDERUNG = '+JSON.stringify(out,null,1)+';\n');
const sum=B.reduce((s,b)=>s+b.n,0);
console.log(B.map(b=>b.name+' '+b.n).join(' | '),'Summe',sum);
if(sum!==236)throw new Error('Summe '+sum);
