/**
 * Regel-Kennungen in die Hilfe (G1f): Die Texte im Spiel (Meldungen, Sperrgründe, Tooltips, Partieende) nennen
 * keine Kennungen wie „R-6.4“ mehr; die Oberfläche entfernt sie beim Anzeigen mit `stripRuleIds`. Die
 * Kennungen stehen stattdessen mit einer kurzen Erklärung in der Hilfe (`ruleHelp`). Die Quelltexte und ihre
 * Tests behalten die Kennungen, damit die Regel weiter nachvollziehbar bleibt. Rein, ohne DOM.
 */
import type { GameData } from "@game/engine";

const RULE_ID = String.raw`R-\d+(?:\.\d+)*`;
/** „ (R-6.4)“, „ (R-11.3, R-11.4)“ – ganze Klammer mit führendem Leerzeichen. */
const RULE_PARENS = new RegExp(String.raw`\s*\(${RULE_ID}(?:\s*(?:,|/|und)\s*${RULE_ID})*\)`, "g");
/** „…, R-12.5)“ – Kennung am Ende eines Klammerinhalts. */
const RULE_TAIL = new RegExp(String.raw`,\s*${RULE_ID}(?=\))`, "g");
/** Kennung irgendwo sonst. */
const RULE_ANY = new RegExp(RULE_ID, "g");
const RULE_ID_MATCH = new RegExp(RULE_ID, "g");

/** G1f: Text ohne Regel-Kennungen für die Anzeige im Spiel. */
export function stripRuleIds(text: string): string {
  return text.replace(RULE_PARENS, "").replace(RULE_TAIL, "").replace(RULE_ANY, "").replace(/ {2,}/g, " ").replace(/ +([.,;:])/g, "$1");
}

/** Alle Regel-Kennungen eines Textes in der Reihenfolge ihres Auftretens (ohne Doppelte). */
export function ruleIdsIn(text: string): string[] {
  return [...new Set(text.match(RULE_ID_MATCH) ?? [])];
}

export interface RuleHelpEntry {
  id: string;
  title: string;
  text: string;
}

/**
 * G1f: Regeln, auf die sich die Texte im Spiel beziehen, mit kurzer Erklärung für die Hilfe. Zahlen kommen aus
 * `config.json`. Jede Kennung, die irgendwo in einem angezeigten Text steht, muss hier vorkommen (Test).
 */
export function ruleHelp(data: GameData): RuleHelpEntry[] {
  const c = data.config;
  return [
    { id: "R-3.6", title: "Kapazität", text: `An deinen Fronten und in der Mitte stehen zusammen höchstens ${c.boardCapacity} Einheiten; Anführer und Tokens zählen nicht mit. Ab Anführer-Stufe 2 und 4 je ein Platz mehr.` },
    { id: "R-6.4", title: "Ressourcen", text: "Ressourcenkarten auf der Hand werden zu Beginn des Ausspielens automatisch ausgespielt; ihr Gold kommt in den Rundenvorrat." },
    { id: "R-7.6", title: "Entnahme", text: "Gold aus der Schatzkammer darfst du in jedem Schritt in den Rundenvorrat nehmen; fehlt beim Bezahlen Gold, wird es ohnehin aus der Schatzkammer genommen." },
    { id: "R-11.3", title: "Gleichzeitige Käufe", text: "Alle Käufe werden beim Aufdecken gleichzeitig ausgewertet. Von einem Stapel kannst du höchstens so viele Kopien kaufen, wie er zu Rundenbeginn hat. Wollen mehrere Spieler zusammen mehr, bekommen trotzdem alle ihre Kopien: Fehlende Kopien werden erzeugt, der Stapel steht danach auf 0." },
    { id: "R-11.4", title: "Leerer Stapel", text: "Aus einem leeren Stapel kann nicht gekauft werden." },
    { id: "R-12.5", title: "Übriges Gold", text: "Was am Rundenende im Rundenvorrat übrig ist, geht automatisch in die Schatzkammer; Gold verfällt nie." },
    { id: "R-13.2", title: "Platzierung", text: "Wer später ausscheidet, ist besser platziert. Scheiden mehrere gleichzeitig aus, entscheidet das Leben vor dem Schaden dieser Runde, dann die Machtpunkte." },
    { id: "R-13.3", title: "Machtsieg", text: `Wer am Ende der Kampfauswertung ${c.powerToWin} Machtpunkte hat, gewinnt sofort; die anderen werden nach Leben, dann Machtpunkten platziert.` },
    { id: "R-13.4", title: "Letzter Spieler", text: "Ist nur noch ein Spieler im Spiel, gewinnt er." },
    { id: "R-13.5", title: "Rundenlimit", text: `Nach Runde ${c.maxRounds} endet die Partie; Platzierung nach Leben, dann Machtpunkten.` },
    { id: "R-14.5", title: "Vernichtet", text: "Ein vernichteter Anführer fehlt bis zur übernächsten Planung; so lange gibt es keine Anführer-Fähigkeit." },
  ];
}
