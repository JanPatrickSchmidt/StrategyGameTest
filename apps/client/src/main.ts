/**
 * Einstieg des Browser-Clients (C1): startet eine Partie gegen 3 Bots, zeigt den Zustand als Text und
 * darüber das 3D-Brett (C2) und die Planungsleiste (C3a). Während der Planung zeigt das Brett die Vorschau;
 * Einheiten lassen sich direkt auf dem Brett platzieren und bewegen (C3b). Nach jeder Runde spielt das Brett die
 * Kämpfe dieser Runde aus dem Ereignisprotokoll ab (C4c1, R-19.2), seit C4c2b mit den Anführer-Fähigkeiten und
 * Zaubern davor und dem Durchbruch-Schaden und den Zaubern danach. Unter der Planung stehen die eigenen Karten
 * (C5b1); in der letzten Runde gekaufte Karten sind als „neu“ markiert und werden in der Meldung genannt.
 * Rechts stehen die Spieler als Kacheln in ihren Farben (C6a, seit G1c), am Spielende darüber das Ergebnis mit Sieger,
 * Siegart und Platzierung (C6b). Endet die Partie, rückt das Ergebnis nach der Wiedergabe der letzten Runde in den
 * Sichtbereich (C6c). Seit G1f nennen Meldungen und Ergebnis keine Regel-Kennungen mehr; die stehen mit kurzer
 * Erklärung in der Hilfe. Seit G1g1 bleiben Spielerleiste, Zustands-Text, Karten, Ergebnis und Meldung während der
 * Wiedergabe auf dem Stand vor der Runde und springen erst nach ihrem Ende (oder dem Überspringen) auf die neue Runde.
 */
import { loadGameData, type PlayerView } from "@game/engine";
import { cardRulesText } from "./cardRules";
import { EVOLUTION_QUERY_KEY, evolutionFromQuery, evolutionRoundNote, planningBoardView, withClientEvolution } from "./evolutionChoice";
import { boughtInRound, boughtNote, CARD_ZONE_NAMES, cardCountText, ownCardOverview } from "./cardOverview";
import { REPLAY_SPEEDS, type ReplaySpeed } from "./combatReplay";
import { RoundReplayPlayer, roundReplay } from "./effectReplay";
import { roundPlacements } from "./roundPlacements";
import { replayProgressLabel, roundStatusText } from "./roundAnimation";
import { createBoardScene, type BoardScene } from "./scene";
import { shadowRefreshModeFromQuery } from "./shadowRefresh";
import { isViewToggleKey, nextViewMode, viewToggleText } from "./viewToggle";
import { PlanningPanel } from "./planningPanel";
import { GameSession, HUMAN } from "./session";
import { scoreboard } from "./scoreboard";
import { playerTiles } from "./playerTiles";
import { gameEndMessage, gameEndSummary, resultReveal } from "./gameEnd";
import { nextSeed, ResultOverlayControl, resultOverlayModel } from "./resultOverlay";
import { formatState } from "./stateText";
import { ruleHelp, stripRuleIds } from "./ruleHelp";
import { ReplayHold, replayingMessage } from "./replayHold";

// V3a (M5): `?evolution=an` spielt mit eingeschaltetem Schalter Evolution (Standard aus).
const data = withClientEvolution(loadGameData(), evolutionFromQuery(window.location.search));

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Element #${id} fehlt`);
  return found as T;
}

const stateText = element<HTMLPreElement>("state");
const scoreHeader = element<HTMLParagraphElement>("score-header");
const scoreTable = element<HTMLDivElement>("scoreboard");
element<HTMLSpanElement>("power-goal").textContent = String(data.config.powerToWin);
const resultPanel = element<HTMLDivElement>("result");
const resultHeadline = element<HTMLParagraphElement>("result-headline");
const resultReason = element<HTMLParagraphElement>("result-reason");
const resultSubline = element<HTMLParagraphElement>("result-subline");
const resultCard = element<HTMLDivElement>("result-card");
const resultNewGame = element<HTMLButtonElement>("result-new-game");
const resultClose = element<HTMLButtonElement>("result-close");
const resultReopen = element<HTMLButtonElement>("result-reopen");
const resultTable = element<HTMLTableElement>("result-table");
const cardsList = element<HTMLUListElement>("cards");
const seedInput = element<HTMLInputElement>("seed");
const message = element<HTMLParagraphElement>("message");

// G1f: Regeln, auf die sich die Texte im Spiel beziehen, mit Kennung und kurzer Erklärung in der Hilfe.
{
  const list = element<HTMLDListElement>("help-rules");
  for (const rule of ruleHelp(data)) {
    const dt = document.createElement("dt");
    dt.textContent = `${rule.id} ${rule.title}`;
    const dd = document.createElement("dd");
    dd.textContent = rule.text;
    list.append(dt, dd);
  }
}
const buttons = {
  newGame: element<HTMLButtonElement>("new-game"),
  pass: element<HTMLButtonElement>("pass"),
  autopilot: element<HTMLButtonElement>("autopilot"),
  toEnd: element<HTMLButtonElement>("to-end"),
};
// G3d: Umschalter „Eigene Arenen“ / „Gesamtansicht“ unten links auf dem Brett (beim Planen, nicht in der Wiedergabe).
const viewToggle = element<HTMLButtonElement>("view-toggle");
const replayControls = {
  panel: element<HTMLDivElement>("replay"),
  status: element<HTMLSpanElement>("replay-status"),
  progress: element<HTMLDivElement>("replay-progress"),
  speed: element<HTMLSelectElement>("replay-speed"),
  skip: element<HTMLButtonElement>("replay-skip"),
  skipAll: element<HTMLButtonElement>("replay-skip-all"),
};

let scene: BoardScene | null = null;
try {
  scene = createBoardScene(element<HTMLCanvasElement>("board"), {
    data,
    layout: { ...data.config.arenas, reserveSlots: data.config.reserveSlots },
    startLife: data.config.startingLife,
    players: data.config.players,
    viewer: HUMAN,
    // G1g2: Die Wiedergabe-Leiste liegt über dem unteren Rand des Bretts; die Kamera rahmt die Arena darüber.
    occludedBottomPx: () => (replayControls.panel.hidden ? 0 : replayControls.panel.offsetHeight + 8),
    // G3e: `?schatten=immer` zeichnet die Schattenkarte wie vor G3e in jedem Bild (für die Bildraten-Messung).
    shadowRefresh: shadowRefreshModeFromQuery(window.location.search),
    // Die Leiste entsteht erst weiter unten; die Brett-Eingaben werden bei Benutzung an sie weitergereicht.
    input: {
      canDrag: (unitId) => planning.canDrag(unitId),
      onUnitClick: (unitId) => planning.clickUnit(unitId),
      onLocationClick: (location) => planning.clickLocation(location),
      onUnitDrop: (unitId, location) => planning.dropUnit(unitId, location),
    },
  });
  // G3e: Zähler für `npm run bildrate` (tools/screenshots/bildrate.mjs).
  const probeScene = scene;
  // G4e: dazu, was die Wiedergabe gerade zeichnet (tools/screenshots/ueberspringen.mjs).
  (window as unknown as { __boardProbe?: { shadowRenders(): number; frames(): number; effects(): ReturnType<BoardScene["effectStats"]> } }).__boardProbe = {
    shadowRenders: () => probeScene.renderStats().shadowRenders,
    frames: () => probeScene.renderStats().frames,
    effects: () => probeScene.effectStats(),
  };
} catch (error) {
  element<HTMLCanvasElement>("board").hidden = true;
  element<HTMLParagraphElement>("no-3d").hidden = false;
  console.warn("3D-Anzeige nicht verfügbar", error);
}

function seedFromUrl(): number {
  const raw = new URLSearchParams(window.location.search).get("seed");
  const parsed = raw === null ? NaN : Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 1;
}

let session = new GameSession(data, { seed: seedFromUrl() });
seedInput.value = String(session.options.seed);

const planning = new PlanningPanel(element<HTMLDivElement>("planning"), data, {
  onChange: (preview, note) => {
    scene?.update(preview);
    scene?.setMarkers(planning.targets(), planning.selectedUnit());
    // G1g1: Während der Wiedergabe bleibt die Meldung „Kämpfe werden abgespielt“ stehen.
    if (hold.holding) return;
    message.textContent = stripRuleIds(note) || `Runde ${preview.round}: Planung läuft, noch nicht bestätigt.`;
    message.title = message.textContent;
  },
  onConfirm: () =>
    guarded(() =>
      resolveRound(() => {
        const builder = planning.active;
        if (!builder) return "Keine Planung offen.";
        const result = session.submitHuman(builder.planning());
        return result.ok ? "" : `Planung abgelehnt: ${result.reason}`;
      }),
    ),
},
  element<HTMLDivElement>("shop"),
);
// G1e: Esc blendet die Kaufleiste über dem Brett aus; G1h: ebenso die Ergebnis-Einblendung am Partieende.
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !resultPanel.hidden) resultClose.click();
  else if (event.key === "Escape" && planning.shopVisible) planning.toggleShop(false);
});

function showViewToggle(): void {
  if (!scene) {
    viewToggle.hidden = true;
    return;
  }
  const text = viewToggleText(scene.viewMode());
  viewToggle.textContent = text.label;
  viewToggle.title = text.title;
  viewToggle.hidden = !replayControls.panel.hidden;
}
function toggleView(): void {
  if (!scene || !replayControls.panel.hidden) return;
  scene.setViewMode(nextViewMode(scene.viewMode()));
  showViewToggle();
}
viewToggle.addEventListener("click", toggleView);
document.addEventListener("keydown", (event) => {
  const target = event.target instanceof HTMLElement ? event.target : null;
  const pressed = { key: event.key, ctrlKey: event.ctrlKey, metaKey: event.metaKey, altKey: event.altKey, targetTag: target?.tagName ?? "", targetEditable: target?.isContentEditable ?? false };
  if (!event.repeat && isViewToggleKey(pressed)) toggleView();
});
showViewToggle();

/** G1g1: hält das Ergebnis der Runde zurück, solange ihre Kämpfe abgespielt werden. */
const hold = new ReplayHold();

/** C5b1: zuletzt aufgelöste Runde der laufenden Partie (für „neu gekauft“); `null` = noch keine. */
let lastResolved: { session: GameSession; round: number } | null = null;

/** C5b1: eigene Karten je Bereich, Käufe der zuletzt aufgelösten Runde hervorgehoben. */
function renderCards(): void {
  const view = hold.shownView(session.view());
  const round = lastResolved?.session === session ? lastResolved.round : null;
  const fresh = new Set(round === null ? [] : boughtInRound(view.log, round, HUMAN).map((b) => b.cardInstanceId));
  cardsList.replaceChildren();
  for (const zone of ownCardOverview(data, view, fresh)) {
    const item = document.createElement("li");
    item.append(`${CARD_ZONE_NAMES[zone.zone]} (${zone.total}): `);
    if (zone.cards.length === 0) item.append("–");
    zone.cards.forEach((card, i) => {
      if (i > 0) item.append(", ");
      const span = document.createElement("span");
      span.textContent = cardCountText(card);
      // C5b2: Kartentext als Tooltip (Maus über den Kartennamen).
      const cardData = data.cards.get(card.cardId);
      if (cardData) span.title = cardRulesText(data, cardData);
      if (card.newCount > 0) span.className = "new";
      item.append(span);
    });
    cardsList.append(item);
  }
}

/**
 * G1c: Spielerleiste – je Spieler eine Kachel in seiner Spielerfarbe (wie auf dem Brett) mit Anführer, Stufe, Leben,
 * Macht, Serie und Front-Hinweis; Einzelheiten beim Überfahren (oder mit der Tastatur fokussiert).
 */
function renderScoreboard(): void {
  const view = hold.shownView(session.view());
  const board = scoreboard(data, view);
  scoreHeader.textContent = board.header;
  const tiles = playerTiles(data, board, view.viewer, view.result !== null).map((tile) => {
    const box = document.createElement("div");
    box.className = ["player-tile", tile.isViewer ? "viewer" : "", tile.eliminated ? "out" : ""].join(" ").trim();
    box.style.setProperty("--player-color", tile.color);
    box.tabIndex = 0;
    box.dataset.player = String(tile.player);
    const head = document.createElement("div");
    head.className = "tile-head";
    const name = document.createElement("span");
    name.className = "tile-name";
    name.textContent = tile.name;
    const leader = document.createElement("span");
    leader.className = "tile-leader";
    leader.textContent = tile.leader;
    head.append(name, leader);
    const stats = document.createElement("div");
    stats.className = "tile-stats";
    for (const [label, text] of [["Leben", tile.life], ["Macht", tile.power]] as const) {
      const stat = document.createElement("span");
      stat.className = "tile-stat";
      stat.title = label;
      stat.textContent = label === "Macht" ? `✦ ${text}` : text;
      stats.append(stat);
    }
    const streak = document.createElement("div");
    streak.className = "tile-line";
    streak.textContent = `Serie: ${tile.streak}`;
    const front = document.createElement("div");
    front.className = "tile-line tile-front";
    front.textContent = tile.front;
    const details = document.createElement("dl");
    details.className = "tile-details";
    for (const [label, text] of tile.details) {
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = text;
      details.append(dt, dd);
    }
    box.append(head, stats, streak, front, details);
    return box;
  });
  scoreTable.replaceChildren(...tiles);
}

/** G1h: ob die Ergebnis-Einblendung über dem Brett geschlossen wurde (je Partie). */
const resultOverlay = new ResultOverlayControl();

/**
 * C6b/G1h: Ergebnis am Spielende (Sieger, Siegart, Platzierung aller Spieler) als Einblendung über dem Brett;
 * geschlossen bleibt ein Knopf „Ergebnis anzeigen“. Während der Partie ausgeblendet.
 */
function renderResult(): string | null {
  const summary = gameEndSummary(data, hold.shownView(session.view()));
  const state = resultOverlay.state(session, summary !== null);
  resultPanel.hidden = state !== "open";
  resultReopen.hidden = state !== "closed";
  if (!summary) return null;
  const model = resultOverlayModel(summary, HUMAN, data.config.powerToWin, session.options.seed);
  resultCard.className = `result-card mood-${model.mood}`;
  resultHeadline.textContent = model.headline;
  resultSubline.textContent = model.subline;
  resultReason.textContent = stripRuleIds(model.reason);
  resultNewGame.textContent = model.newGameLabel;
  const head = document.createElement("tr");
  for (const name of model.columns) {
    const th = document.createElement("th");
    th.textContent = name;
    head.append(th);
  }
  const rows = model.rows.map((row) => {
    const tr = document.createElement("tr");
    tr.className = `place-${row.placement}${row.isViewer ? " viewer" : ""}`;
    row.cells.forEach((text, i) => {
      const td = document.createElement("td");
      if (i === 0) td.className = "place";
      td.textContent = text;
      tr.append(td);
    });
    return tr;
  });
  resultTable.replaceChildren(head, ...rows);
  return gameEndMessage(summary);
}

/** C6c: Partie, deren Ergebnis schon angezeigt wird, und ob es nach der laufenden Wiedergabe gezeigt werden soll. */
let resultShownFor: GameSession | null = null;
let revealAfterReplay = false;

function revealResult(): void {
  revealAfterReplay = false;
  if (!resultPanel.hidden) resultPanel.scrollIntoView({ block: "start", behavior: "smooth" });
}

/** Partie und Runde der offenen Planung; ein neuer Entwurf entsteht nur, wenn sich das ändert. */
let planningFor: { session: GameSession; round: number } | null = null;

function render(note = ""): void {
  const view = session.view();
  // G1g1: Texte und Tafeln zeigen während der Wiedergabe noch den Stand vor der Runde.
  const shown = hold.shownView(view);
  hold.deferNote(note);
  stateText.textContent = formatState(data, shown);
  renderScoreboard();
  const endMessage = renderResult();
  const reveal = resultReveal(resultShownFor === session, endMessage !== null, replayPlayer !== null);
  resultShownFor = endMessage !== null ? session : null;
  if (endMessage === null) revealAfterReplay = false;
  else if (reveal === "afterReplay") revealAfterReplay = true;
  else if (reveal === "now") revealResult();
  renderCards();
  const waiting = session.status === "waitingForHuman";
  // Neue Planung nach jeder Runde (bzw. neuer Partie); das Brett zeigt die Vorschau des Entwurfs.
  const current = waiting ? { session, round: view.round } : null;
  if (current?.session !== planningFor?.session || current?.round !== planningFor?.round) {
    planningFor = current;
    planning.start(waiting ? session.planner() : null);
  }
  scene?.update(planning.active ? planningBoardView(planning.active) : view);
  scene?.setMarkers(planning.targets(), planning.selectedUnit());
  buttons.pass.disabled = !waiting;
  buttons.autopilot.disabled = !waiting;
  buttons.toEnd.disabled = !waiting;
  // C6b: Am Spielende ist „Neue Partie“ der Hauptknopf. G1d: Während der Planung ist „Planung bestätigen“ der
  // einzige primäre Knopf (der Autopilot im Menü nicht mehr).
  buttons.newGame.classList.toggle("primary", !waiting);
  const fallback = waiting ? `Runde ${view.round}: plane deinen Zug und bestätige ihn.` : "Die Partie ist beendet.";
  // Die Ergebnis-Meldung geht vor; eine Notiz der letzten Aktion (z. B. Käufe) wird angehängt.
  message.textContent = hold.holding
    ? replayingMessage(shown.round)
    : stripRuleIds(endMessage ? [endMessage, note].filter(Boolean).join(" ") : note || fallback);
  // G1b: Die Meldung steht einzeilig in der Rundenleiste; der volle Text erscheint beim Überfahren.
  message.title = message.textContent;
}

/** C4c1/C4c2b: laufende Wiedergabe der Runde (nur mit 3D-Brett). */
let replayPlayer: RoundReplayPlayer | null = null;

function selectedSpeed(): ReplaySpeed {
  const value = Number(replayControls.speed.value);
  return REPLAY_SPEEDS.find((s) => s === value) ?? 1;
}

/** Spielt die gerade aufgelöste Runde `round` ab (R-19.2: nur aus dem Protokoll der eigenen Sicht). */
function startReplay(round: number, before: PlayerView): void {
  if (!scene) return;
  const log = session.view().log;
  const player = new RoundReplayPlayer(roundReplay(data, log, round), roundPlacements(data, log, round));
  if (player.segments.length === 0) return;
  player.setSpeed(selectedSpeed());
  replayPlayer = player;
  hold.hold(before);
  replayControls.panel.hidden = false;
  showViewToggle();
  let lastText = "";
  let lastPercent = -1;
  scene.playReplay(player, (finished) => {
    if (finished) {
      if (replayPlayer === player) {
        replayPlayer = null;
        replayControls.panel.hidden = true;
        showViewToggle();
        // G1g1: erst jetzt Leiste, Tafel und Meldung auf die neue Runde stellen (zeigt auch das Ergebnis am Spielende).
        if (hold.holding) render(hold.release());
        if (revealAfterReplay) revealResult();
      }
      return;
    }
    const text = roundStatusText(data, player.segments, { ...player.position(), clock: player.clock() }, HUMAN);
    if (text !== lastText) replayControls.status.textContent = lastText = text;
    // G1g2: Fortschritt der ganzen Runde als Balken (ganze Prozent, damit nicht jedes Bild neu gesetzt wird).
    const percent = Math.round(player.progress() * 100);
    if (percent !== lastPercent) {
      lastPercent = percent;
      replayControls.progress.setAttribute("aria-valuenow", String(percent));
      replayControls.progress.title = replayProgressLabel(player.progress());
      const fill = replayControls.progress.firstElementChild;
      if (fill instanceof HTMLElement) fill.style.width = `${percent}%`;
    }
  });
}

/** Führt eine Planungsaktion aus und spielt danach die Kämpfe der aufgelösten Runde ab. */
function resolveRound(action: () => string | void): string | void {
  const view = session.view();
  const round = view.round;
  const before = session;
  const note = action();
  // Abgelehnte Planungen lösen nichts auf; dann gibt es für diese Runde noch keine Kämpfe im Protokoll.
  if (session !== before) return note;
  startReplay(round, view);
  lastResolved = { session, round };
  // V3c: die Meldung nennt auch bereite Evolutionen (und Stufe 3 im schon gewählten Ast) vom Rundenende.
  return note || [boughtNote(data, session.view(), round), evolutionRoundNote(data, session.view(), round)].filter((t) => t !== "").join(" ");
}

// G1b: Menü schließen, sobald eine seiner Aktionen gewählt wurde (die Meldung oben zeigt dann das Ergebnis).
const menu = element<HTMLDetailsElement>("menu");
for (const button of Object.values(buttons)) button.addEventListener("click", () => (menu.open = false));

replayControls.speed.addEventListener("change", () => replayPlayer?.setSpeed(selectedSpeed()));
replayControls.skip.addEventListener("click", () => replayPlayer?.skipCurrent());
replayControls.skipAll.addEventListener("click", () => scene?.stopReplay());

function guarded(action: () => string | void): void {
  try {
    render(action() ?? "");
  } catch (error) {
    render(`Fehler: ${error instanceof Error ? error.message : String(error)}`);
  }
}

buttons.newGame.addEventListener("click", () =>
  guarded(() => {
    // Die abgebrochene Wiedergabe der alten Partie soll nicht mehr zu deren Ergebnis scrollen.
    revealAfterReplay = false;
    scene?.stopReplay();
    const seed = Number.parseInt(seedInput.value, 10);
    session = new GameSession(data, { seed: Number.isFinite(seed) && seed >= 0 ? seed : 1 });
    const url = new URL(window.location.href);
    url.searchParams.set("seed", String(session.options.seed));
    window.history.replaceState(null, "", url);
    return `Neue Partie mit Seed ${session.options.seed}.`;
  }),
);
// V3a: Schalter Evolution im Menü; Umschalten lädt die Seite mit `?evolution=an` neu (neue Partie, gleicher Seed).
{
  const toggle = element<HTMLInputElement>("evolution-toggle");
  toggle.checked = data.config.features.evolution;
  toggle.addEventListener("change", () => {
    const url = new URL(window.location.href);
    if (toggle.checked) url.searchParams.set(EVOLUTION_QUERY_KEY, "an");
    else url.searchParams.delete(EVOLUTION_QUERY_KEY);
    window.location.assign(url);
  });
}
// G1h: Knöpfe der Ergebnis-Einblendung.
resultNewGame.addEventListener("click", () => {
  seedInput.value = String(nextSeed(session.options.seed));
  buttons.newGame.click();
});
resultClose.addEventListener("click", () => {
  resultOverlay.dismiss();
  render();
});
resultReopen.addEventListener("click", () => {
  resultOverlay.reopen();
  render();
});
buttons.pass.addEventListener("click", () =>
  guarded(() =>
    resolveRound(() => {
      const result = session.pass();
      return result.ok ? "" : `Planung abgelehnt: ${result.reason}`;
    }),
  ),
);
buttons.autopilot.addEventListener("click", () =>
  guarded(() =>
    resolveRound(() => {
      const result = session.autopilot();
      return result.ok ? "" : `Planung abgelehnt: ${result.reason}`;
    }),
  ),
);
buttons.toEnd.addEventListener("click", () =>
  guarded(() => {
    scene?.stopReplay();
    session.autopilotToEnd();
  }),
);

render();
