/**
 * Planungsleiste im Browser (C3a): zeigt den Planungsentwurf (`PlanBuilder`) als schlichte HTML-Bedienung.
 * Schritte Ausspielen, Kaufen, Aufstellen (R-5) mit freiem Wechsel, Gold, automatisch ausgespielte Münzen,
 * Hand, Ortsauswahl mit Feldnamen (R-3.8), Liste der geplanten Aktionen und Bestätigen; seit C3c2 auch Genesen
 * (R-7.5), Entnahme aus der Schatzkammer (R-7.6) und alternative Kosten beim Ausspielen (R-14.6); seit C3d1
 * Astwahl (R-7.7) und Anführer-Fähigkeit mit Ziel (R-7.4, R-16.6); seit C5a der Schritt Kaufen (R-11) mit
 * Königreich, Basisstapeln und Klassen-Pool sowie dem Hinweis zum automatischen Einzahlen (R-12.5); seit G1e
 * steht das Kaufangebot als ein- und ausblendbare Leiste über dem Brett (`shopHost`); seit G1f nummerierte
 * Schrittleiste mit Zählern, kompakte Liste „Geplant“ und Texte ohne Regel-Kennungen (die stehen in der Hilfe).
 * Die Logik liegt in `planner.ts`; hier wird nur gezeichnet und weitergereicht.
 */
import { type ActionTarget, type GameData, type PlanningAction, type PlayerView, type RejectionReason, type UnitId, type UnitLocation } from "@game/engine";
import { addBuy, boughtCounts, buyOptions, buySpending, depositText } from "./buyOffer";
import { shopSections, shopToggleText } from "./shopBar";
import { cardRulesLines, cardRulesText } from "./cardRules";
import { choiceHint, choiceTitle, evolutionChoices, formLabel, formLines, planningBoardView, setEvolution } from "./evolutionChoice";
import { goldView, handCardViews } from "./handBar";
import { applyTarget, type BoardSelection, isRelocatable, targetLocations, validSelection } from "./boardInput";
import { locationName } from "./fieldNames";
import { type AbilityChoice, abilityState, addAbility, branchChoice, branchName, combinePicks, movesTarget, setBranch } from "./leaderPlan";
import { addHeal, addWithdraw, healOptions, NORMAL_PAYMENT, type Payment, paymentChoice, playAction, playLocations, withdrawMax } from "./planExtras";
import { plannedGroups, plannedItemText, removalIndex, stepTabs } from "./planSteps";
import { stripRuleIds } from "./ruleHelp";
import { addSpell, SLOT_LABELS, spellTargetChoice, type TargetChoice, type TargetOption } from "./spellTargets";
import {
  actionNote,
  handCards,
  locationKey,
  type PlanBuilder,
  playedCards,
  reasonText,
  unitOptionText,
} from "./planner";

export interface PlanningPanelHandlers {
  /** Nach jeder Änderung des Entwurfs (für das 3D-Brett und die Meldung). */
  onChange: (preview: PlayerView, note: string) => void;
  onConfirm: () => void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

function locationSelect(data: GameData, view: PlayerView, locations: readonly UnitLocation[]): HTMLSelectElement {
  const select = el("select");
  for (const loc of locations) select.append(el("option", { value: locationKey(loc), textContent: locationName(data.config, view.viewer, loc) }));
  return select;
}

function selectedLocation(select: HTMLSelectElement, locations: readonly UnitLocation[]): UnitLocation | null {
  return locations.find((loc) => locationKey(loc) === select.value) ?? null;
}

export class PlanningPanel {
  private builder: PlanBuilder | null = null;
  private before: PlayerView | null = null;
  /** Auswahl für das 3D-Brett (C3b): Handkarte oder eigene Einheit. */
  private selection: BoardSelection = null;
  /** C3c1: gewählte Zauberkarte der Hand, deren Ziel gerade gewählt wird. */
  private spellCard: number | null = null;
  /** G1e: Kaufleiste über dem Brett eingeblendet (nur im Schritt Kaufen). */
  private shopOpen = false;

  /** G1d: Bereich, in den die Schritt-Abschnitte zeichnen (der obere, innen scrollende Teil der Planung). */
  private root: HTMLElement;

  constructor(
    private readonly host: HTMLElement,
    private readonly data: GameData,
    private readonly handlers: PlanningPanelHandlers,
    /** G1e: Ort der Kaufleiste über dem Brett; ohne ihn steht das Angebot wie früher in der Planung. */
    private readonly shopHost: HTMLElement | null = null,
  ) {
    this.root = host;
  }

  /** Neue Planung beginnen (`null` = keine Planung offen). */
  start(builder: PlanBuilder | null): void {
    this.builder = builder;
    this.before = builder ? builder.preview() : null;
    this.selection = null;
    this.spellCard = null;
    this.shopOpen = false;
    this.render();
  }

  /** G1e: ist die Kaufleiste gerade eingeblendet? */
  get shopVisible(): boolean {
    return this.builder !== null && this.builder.step === "buy" && this.shopOpen;
  }

  /** G1e: Kaufleiste ein- oder ausblenden (öffnen wechselt in den Schritt Kaufen). */
  toggleShop(open = !this.shopVisible): void {
    if (!this.builder) return;
    if (open && this.builder.step !== "buy") {
      this.builder.setStep("buy");
      this.selection = null;
      this.spellCard = null;
    }
    this.shopOpen = open;
    this.change();
  }

  get active(): PlanBuilder | null {
    return this.builder;
  }

  /** C3b: hervorzuhebende Zielorte für das Brett (leer ohne Auswahl). */
  targets(): UnitLocation[] {
    return this.builder ? targetLocations(this.data, this.builder, this.selection) : [];
  }

  /** C3b: auf dem Brett gewählte eigene Einheit (für die Markierung), sonst `null`. */
  selectedUnit(): UnitId | null {
    return this.selection?.kind === "unit" ? this.selection.unitId : null;
  }

  /** C3b: darf die Einheit auf dem Brett gezogen werden? */
  canDrag(unitId: UnitId): boolean {
    return this.builder !== null && isRelocatable(this.builder, unitId);
  }

  /** C3b: Klick auf eine Einheit des Bretts wählt sie (erneuter Klick hebt die Wahl auf). */
  clickUnit(unitId: UnitId): void {
    if (!this.builder) return;
    if (!isRelocatable(this.builder, unitId)) {
      this.change("Diese Einheit kannst du nicht versetzen.");
      return;
    }
    this.selection = this.selectedUnit() === unitId ? null : { kind: "unit", unitId };
    this.change(this.selection ? "Einheit gewählt: freies Feld anklicken." : "");
  }

  /** C3b: Klick auf einen eigenen Ort des Bretts (`null` = daneben, hebt die Wahl auf). */
  clickLocation(to: UnitLocation | null): void {
    if (!this.builder) return;
    if (!to || !validSelection(this.data, this.builder, this.selection)) {
      if (this.selection) {
        this.selection = null;
        this.change();
      }
      return;
    }
    this.place(to);
  }

  /** C3b: gezogene Einheit losgelassen (`null` = nicht über einem eigenen Ort, nichts passiert). */
  dropUnit(unitId: UnitId, to: UnitLocation | null): void {
    if (!this.builder) return;
    this.selection = { kind: "unit", unitId };
    if (!to) {
      this.selection = null;
      this.change("Kein eigenes Feld getroffen.");
      return;
    }
    this.place(to);
  }

  private place(to: UnitLocation): void {
    if (!this.builder) return;
    const reason = applyTarget(this.data, this.builder, this.selection, to);
    if (!reason) this.selection = null;
    this.change(reason ? `Nicht möglich: ${reasonText(reason)}` : `→ ${locationName(this.data.config, this.builder.player, to)}`);
  }

  private change(note = ""): void {
    this.render();
    if (this.builder) this.handlers.onChange(planningBoardView(this.builder), stripRuleIds(note));
  }

  private add(action: PlanningAction): void {
    if (!this.builder) return;
    const reason = this.builder.add(action);
    if (!reason) this.selection = null;
    this.change(this.before ? actionNote(this.data, this.before, action, reason) : "");
  }

  private render(): void {
    this.host.replaceChildren();
    this.root = this.host;
    const builder = this.builder;
    this.renderShop();
    if (!builder || !this.before) {
      this.root.append(el("p", { className: "hint", textContent: "Gerade ist keine Planung offen." }));
      return;
    }
    const view = builder.preview();

    // G1d: oben der Inhalt des Schritts (scrollt innen), unten immer sichtbar Hand, Gold und „Planung bestätigen“.
    const main = el("div", { className: "plan-main" });
    const dock = this.renderDock(builder, view);
    this.host.append(main, dock);
    this.root = main;
    // G1f: Schrittleiste „1 Ausspielen · 2 Kaufen · 3 Aufstellen“ mit der Zahl der geplanten Aktionen je Schritt.
    const steps = el("div", { className: "row steps" });
    steps.setAttribute("role", "group");
    steps.setAttribute("aria-label", "Planungsschritte");
    for (const tab of stepTabs(builder.step, builder.entries())) {
      const step = tab.step;
      // G1d: „Planung bestätigen“ ist der einzige primäre Knopf; der aktuelle Schritt ist nur hervorgehoben.
      const current = tab.current;
      const button = el(
        "button",
        { className: `step-tab${current ? " current" : ""}`, title: tab.title },
        el("span", { className: "step-number", textContent: String(tab.number) }),
        el("span", { className: "step-name", textContent: tab.name }),
        el("span", {
          className: `step-count${tab.count === 0 ? " empty" : ""}${tab.rejected > 0 ? " has-rejected" : ""}`,
          textContent: String(tab.count),
          title: tab.title,
        }),
      );
      button.dataset["step"] = step;
      button.setAttribute("aria-label", tab.title);
      button.setAttribute("aria-pressed", String(current));
      button.addEventListener("click", () => {
        builder.setStep(step);
        this.selection = null;
        this.spellCard = null;
        // G1e: „Kaufen“ blendet die Kaufleiste über dem Brett ein, die anderen Schritte blenden sie aus.
        this.shopOpen = step === "buy";
        this.change();
      });
      steps.append(button);
    }
    this.root.append(steps);

    const played = playedCards(this.data, view);
    this.root.append(
      el("p", { className: "hint" }, `Automatisch ausgespielt: ${played.length > 0 ? played.map((c) => c.card.name).join(", ") : "nichts"}`),
    );

    this.renderWithdraw(builder, view);

    if (builder.step === "play") this.renderPlay(builder, view);
    else if (builder.step === "buy") this.renderBuy(builder);
    else this.renderPosition(builder, view);

    this.renderList(builder);
  }

  /**
   * G1d: Leiste unten – Handkarten als kleine Karten (gewählt/gesperrt markiert), daneben groß Rundenvorrat und
   * Schatzkammer, rechts „Planung bestätigen“. Ein Klick auf eine Handkarte wechselt bei Bedarf in den Schritt
   * Ausspielen und wählt sie (wie bisher: Einheit → Feld auf dem Brett, Zauber → Ziel).
   */
  private renderDock(builder: PlanBuilder, view: PlayerView): HTMLDivElement {
    const hand = handCards(this.data, view);
    const chosen = this.selection?.kind === "card" ? this.selection.cardInstanceId : this.spellCard;
    const row = el("div", { className: "row hand" });
    row.setAttribute("aria-label", "Hand");
    if (hand.length === 0) row.append(el("span", { className: "hint", textContent: "Hand leer" }));
    for (const card of handCardViews(builder, view, hand, chosen)) {
      const entry = hand.find((c) => c.instanceId === card.instanceId);
      if (!entry) continue;
      const isUnit = entry.card.type === "unit";
      const isSpell = entry.card.type === "spell";
      const button = el(
        "button",
        {
          className: `hand-card ${card.state}`,
          disabled: card.state === "blocked",
          title: stripRuleIds(`${cardRulesText(this.data, entry.card)}${card.blocked ? `\n\nGesperrt: ${card.blocked}` : isUnit ? "\n\nAnklicken: Einheit ausspielen" : isSpell ? "\n\nAnklicken: Zauber legen" : ""}`),
        },
        el("span", { className: "hand-cost", textContent: String(card.cost), title: "Kosten in Gold" }),
        el("span", { className: "hand-name", textContent: card.name }),
        el("span", { className: "hand-type", textContent: card.type }),
        ...(card.stats ? [el("span", { className: "hand-stats", textContent: card.stats })] : []),
        ...(card.blocked ? [el("span", { className: "card-blocked", textContent: card.blocked })] : []),
      );
      button.dataset["state"] = card.state;
      button.setAttribute("aria-pressed", String(card.state === "chosen"));
      button.addEventListener("click", () => this.clickHandCard(builder, entry.instanceId, isSpell, card.state === "chosen"));
      row.append(button);
    }
    const gold = goldView(view);
    const goldBox = el(
      "div",
      { className: "gold", title: "Rundenvorrat: Gold dieser Runde (Rest geht am Rundenende in die Schatzkammer). Schatzkammer: Entnahme jederzeit." },
      el("span", { className: "gold-item" }, el("span", { className: "gold-value", textContent: String(gold.round) }), el("span", { className: "gold-label", textContent: "Rundenvorrat" })),
      el("span", { className: "gold-item" }, el("span", { className: "gold-value", textContent: String(gold.treasury) }), el("span", { className: "gold-label", textContent: "Schatzkammer" })),
    );
    const confirm = el("button", { className: "primary", textContent: "Planung bestätigen" });
    confirm.addEventListener("click", () => this.handlers.onConfirm());
    return el("div", { className: "hand-dock" }, row, goldBox, el("div", { className: "row confirm-row" }, confirm));
  }

  /** G1d: Klick auf eine Handkarte der Leiste unten (erneuter Klick hebt die Wahl auf). */
  private clickHandCard(builder: PlanBuilder, instanceId: number, isSpell: boolean, chosen: boolean): void {
    if (builder.step !== "play") builder.setStep("play");
    if (isSpell) {
      this.selection = null;
      this.spellCard = chosen ? null : instanceId;
      this.change(this.spellCard !== null ? "Zauber gewählt: unten das Ziel wählen und legen." : "");
      return;
    }
    this.spellCard = null;
    this.selection = chosen ? null : { kind: "card", cardInstanceId: instanceId };
    this.change(this.selection ? "Karte gewählt: freies Feld auf dem Brett anklicken oder unten den Ort wählen." : "");
  }

  private renderPlay(builder: PlanBuilder, view: PlayerView): void {
    const hand = handCards(this.data, view);
    const selection = this.selection;
    const selected = selection?.kind === "card" ? hand.find((c) => c.instanceId === selection.cardInstanceId) : undefined;
    const spell = this.spellCard !== null ? hand.find((c) => c.instanceId === this.spellCard && c.card.type === "spell") : undefined;
    // C5b2: Kartentext der gewählten Handkarte sichtbar (nicht nur als Tooltip).
    const shown = spell ?? selected;
    if (shown) {
      const rules = el("div", { className: "card-text" }, el("span", { className: "card-name", textContent: shown.card.name }));
      for (const line of cardRulesLines(this.data, shown.card)) rules.append(el("span", { className: "card-rules", textContent: line }));
      this.root.append(rules);
    }
    if (spell && spell.card.type === "spell") {
      const choice = spellTargetChoice(this.data, builder, spell.instanceId);
      if (choice) this.renderSpellTarget(builder, spell.instanceId, `${spell.card.name} (${SLOT_LABELS[spell.card.slot]})`, choice);
    } else if (selected && selection?.kind === "card") {
      const payment = selection.payment ?? NORMAL_PAYMENT;
      this.renderPayment(builder, selected.instanceId, payment);
      const locations = playLocations(builder, payment);
      const select = locationSelect(this.data, view, locations);
      const go = el("button", { textContent: "Ausspielen" });
      go.addEventListener("click", () => {
        const to = selectedLocation(select, locations);
        if (to) this.add(playAction(selected.instanceId, to, payment));
      });
      this.root.append(el("div", { className: "row" }, el("span", { textContent: `${selected.card.name} nach` }), select, go));
    } else {
      this.root.append(
        el("p", {
          className: "hint",
          textContent:
            "Einheitenkarte wählen, dann ein hervorgehobenes Feld auf dem Brett anklicken (oder den Ort hier wählen). Zauberkarte wählen, dann ihr Ziel.",
        }),
      );
    }
    this.renderHeal(builder);
    this.renderBranch(builder);
    this.renderEvolution(builder);
  }

  /**
   * C5a, R-11: Schritt Kaufen in der Planung. Seit G1e steht das Angebot selbst in der Kaufleiste über dem Brett
   * (`renderShop`); hier bleiben der Knopf zum Ein- und Ausblenden, das bezahlte Gold und was am Rundenende
   * automatisch in die Schatzkammer geht (R-12.5).
   */
  private renderBuy(builder: PlanBuilder): void {
    if (this.shopHost) {
      const total = [...boughtCounts(builder).values()].reduce((a, b) => a + b, 0);
      const toggle = el("button", { className: "shop-toggle", textContent: shopToggleText(this.shopOpen, total) });
      toggle.setAttribute("aria-expanded", String(this.shopOpen));
      toggle.addEventListener("click", () => this.toggleShop());
      this.root.append(
        el("div", { className: "row" }, toggle, el("span", { className: "hint", textContent: "Das Kaufangebot steht als Leiste über dem Brett; Karte anklicken = kaufen." })),
      );
    } else {
      this.root.append(this.shopContent(builder));
    }
    const spent = buySpending(builder);
    if (spent > 0) this.root.append(el("p", { className: "hint", textContent: `Für Käufe bezahlt: ${spent} Gold.` }));
    this.root.append(el("p", { className: "hint deposit", textContent: depositText(builder.preview()) }));
  }

  /** G1e: Kaufleiste über dem Brett zeichnen (oder ausblenden). */
  private renderShop(): void {
    const host = this.shopHost;
    if (!host) return;
    host.replaceChildren();
    const builder = this.builder;
    const open = builder !== null && this.shopVisible;
    host.hidden = !open;
    if (!builder || !open) return;
    const close = el("button", { className: "shop-close", textContent: "✕ Schließen", title: "Kaufleiste ausblenden (Esc)" });
    close.addEventListener("click", () => this.toggleShop(false));
    const gold = goldView(builder.preview());
    const goldLine = `Rundenvorrat ${gold.round} · Schatzkammer ${gold.treasury} Gold`;
    host.append(
      el("div", { className: "shop-head" }, el("strong", { textContent: "Kaufen" }), el("span", { className: "shop-gold", textContent: goldLine }), close),
      this.shopContent(builder),
    );
  }

  /**
   * C5a, R-11, G1e: Kaufangebot in getrennten Abschnitten (Basis, Königreich, eigener Klassen-Pool) als kompakte
   * Karten; der volle Kartentext erscheint beim Überfahren (Tooltip und Infozeile). Ein Klick plant einen Kauf,
   * nicht mögliche Käufe sind gestrichelt und nennen ihren Grund.
   */
  private shopContent(builder: PlanBuilder): HTMLDivElement {
    const info = el("p", { className: "shop-info", textContent: "Maus auf eine Karte: voller Kartentext. Anklicken: kaufen." });
    const body = el("div", { className: "shop-body" });
    for (const section of shopSections(this.data, buyOptions(this.data, builder))) {
      const row = el("div", { className: "row shop-cards" });
      for (const card of section.cards) {
        const button = el(
          "button",
          { className: `shop-card ${card.state}`, disabled: card.state === "blocked", title: stripRuleIds(card.fullText) },
          el("span", { className: "hand-cost", textContent: String(card.cost), title: "Kosten in Gold" }),
          el("span", { className: "hand-name", textContent: card.name }),
          el("span", { className: "hand-type", textContent: card.stats ? `${card.type} · ${card.stats}` : card.type }),
          el("span", { className: "shop-pile", textContent: card.bought > 0 ? `${card.pile} · gekauft ${card.bought}` : card.pile }),
          ...(card.blocked ? [el("span", { className: "card-blocked", textContent: card.blocked })] : []),
        );
        button.dataset["cardId"] = card.cardId;
        button.dataset["state"] = card.state;
        const show = (): void => {
          info.textContent = stripRuleIds(card.fullText);
        };
        button.addEventListener("mouseenter", show);
        button.addEventListener("focus", show);
        button.addEventListener("click", () => {
          const reason = addBuy(builder, card.cardId);
          this.change(this.before ? actionNote(this.data, this.before, { type: "buy", cardId: card.cardId }, reason) : "");
        });
        row.append(button);
      }
      body.append(el("section", { className: "shop-section" }, el("h3", { textContent: section.title }), row));
    }
    return el("div", { className: "shop-content" }, body, info);
  }

  /** C3d1, R-7.7: Astwahl, sobald der Anführer Stufe 2 erreicht hat und noch keinen Ast hat. */
  private renderBranch(builder: PlanBuilder): void {
    const choice = branchChoice(builder);
    if (!choice) return;
    const select = el("select");
    for (const option of choice.options) select.append(el("option", { value: option.id, textContent: option.name, selected: option.id === choice.chosen }));
    const go = el("button", { textContent: choice.chosen ? "Ast ändern" : "Ast wählen" });
    go.addEventListener("click", () => {
      const reason = setBranch(builder, select.value);
      this.change(reason ? `Nicht möglich: ${reasonText(reason)}` : `Ast gewählt: ${branchName(builder, select.value)}.`);
    });
    const first = choice.options[0];
    const hint = choice.chosen ? "" : ` (ohne Wahl gilt ${first ? first.name : "der erste Ast"})`;
    this.root.append(el("div", { className: "row" }, el("span", { textContent: `Anführer Stufe 2 – Ast${hint}:` }), select, go));
  }

  /**
   * V3a, E-4, E-8: Astwahl der Evolution. Je Einheit mit bereiter Evolution beide Formen nebeneinander mit Werten,
   * neuen Schlüsselwörtern und Fähigkeiten; ein Klick auf eine Form plant die Wahl (oder ändert sie).
   */
  private renderEvolution(builder: PlanBuilder): void {
    for (const choice of evolutionChoices(this.data, builder.startView(), builder.entries())) {
      const forms = el("div", { className: "evolution-forms" });
      for (const option of choice.options) {
        const chosen = option.branch === choice.chosen;
        const button = el(
          "button",
          { className: `evolution-form${chosen ? " chosen" : ""}`, title: formLines(option).join("\n") },
          el("strong", { textContent: formLabel(option) }),
          ...formLines(option).map((line) => el("span", { className: "evolution-line", textContent: line })),
        );
        button.setAttribute("aria-pressed", String(chosen));
        button.dataset["unitId"] = String(choice.unitId);
        button.dataset["branch"] = option.branch;
        button.addEventListener("click", () => {
          const reason = setEvolution(builder, choice.unitId, option.branch);
          this.change(reason ? `Nicht möglich: ${reasonText(reason)}` : `${choice.unitName} entwickelt sich zu ${option.formName}.`);
        });
        forms.append(button);
      }
      this.root.append(
        el(
          "div",
          { className: "evolution-choice" },
          el("p", { className: "evolution-title", textContent: `${choiceTitle(choice)} – Ast wählen:` }),
          forms,
          el("p", { className: "hint", textContent: choiceHint(choice) }),
        ),
      );
    }
  }

  /** Auswahlliste mit Gruppen (z. B. Felder nach Arena); Wert = Index in `options`, optional mit leerem Eintrag. */
  private optionSelect(options: readonly TargetOption[], emptyLabel?: string): HTMLSelectElement {
    const select = el("select");
    if (emptyLabel !== undefined) select.append(el("option", { value: "", textContent: emptyLabel }));
    const groups = new Map<string, HTMLOptGroupElement>();
    for (const [i, option] of options.entries()) {
      const node = el("option", { value: String(i), textContent: option.label });
      if (option.group) {
        let group = groups.get(option.group);
        if (!group) {
          group = el("optgroup", { label: option.group });
          groups.set(option.group, group);
          select.append(group);
        }
        group.append(node);
      } else select.append(node);
    }
    return select;
  }

  /** C3d1, R-7.4: Anführer-Fähigkeit mit Ziel (höchstens einmal, kostenlos) oder bewusst keine. */
  private renderAbility(builder: PlanBuilder): void {
    const state = abilityState(this.data, builder);
    const title = `Anführer-Fähigkeit ${state.name} (${state.levelText})`;
    if (state.unavailable) {
      this.root.append(el("p", { className: "hint", textContent: `${title}: Anführer ist vernichtet, in dieser Runde keine Fähigkeit.` }));
      return;
    }
    if (state.planned) {
      this.root.append(el("p", { className: "hint", textContent: `${title}: gewählt (zum Ändern unten in „Geplant“ entfernen).` }));
      return;
    }
    const done = (reason: RejectionReason | null): void => this.change(reason ? `Nicht möglich: ${reasonText(reason)}` : "Anführer-Fähigkeit gewählt.");
    const go = el("button", { textContent: "Fähigkeit wählen" });
    const skip = el("button", { textContent: "Keine Fähigkeit" });
    skip.addEventListener("click", () => done(addAbility(builder, { kind: "none" })));
    const read = this.renderAbilityChoice(state.choice, title);
    go.addEventListener("click", () => {
      const target = read();
      if (target === undefined) {
        this.change("Erst ein Ziel wählen.");
        return;
      }
      done(addAbility(builder, target));
    });
    this.root.append(el("div", { className: "row" }, go, skip));
  }

  /** Zeichnet die Zielwahl der Fähigkeit und liefert eine Funktion, die die aktuelle Wahl ausliest. */
  private renderAbilityChoice(choice: AbilityChoice, title: string): () => ActionTarget | undefined {
    switch (choice.kind) {
      case "none":
        this.root.append(el("p", {}, `${title}: ohne Ziel`));
        return () => ({ kind: "none" });
      case "pick": {
        if (choice.options.length === 0) {
          this.root.append(el("p", { className: "hint", textContent: `${title}: kein gültiges Ziel` }));
          return () => undefined;
        }
        if (choice.max <= 1) {
          const select = this.optionSelect(choice.options);
          this.root.append(el("div", { className: "row" }, el("span", { textContent: `${title}: Ziel` }), select));
          return () => choice.options[Number(select.value)]?.target;
        }
        // Mehrere Ziele (z. B. Zonen bei „Weite“, Felder bei „Kette“): Ankreuzen, höchstens `max`.
        const boxes: { box: HTMLInputElement; option: TargetOption }[] = [];
        const list = el("div", { className: "row card-choice" });
        for (const option of choice.options) {
          const box = el("input", { type: "checkbox" });
          boxes.push({ box, option });
          list.append(el("label", {}, box, ` ${option.label}`));
        }
        this.root.append(el("p", {}, `${title}: bis zu ${choice.max} Ziele ankreuzen`), list);
        return () => combinePicks(boxes.filter((b) => b.box.checked).map((b) => b.option.target)) ?? undefined;
      }
      case "moves": {
        if (choice.units.length === 0 || choice.destinations.length === 0) {
          this.root.append(el("p", { className: "hint", textContent: `${title}: keine Einheit oder kein freies Feld` }));
          return () => undefined;
        }
        // R-16.6: je Zeile eine eigene Einheit und ein freies Feld einer Arena, an der du teilnimmst.
        this.root.append(el("p", {}, `${title}: bis zu ${choice.max} Einheiten versetzen (auch in die gegnerische Hälfte)`));
        const rows: { unit: HTMLSelectElement; to: HTMLSelectElement }[] = [];
        for (let i = 0; i < choice.max; i += 1) {
          const unit = el("select");
          unit.append(el("option", { value: "", textContent: "– keine –" }));
          for (const option of choice.units) unit.append(el("option", { value: String(option.unitId), textContent: option.label }));
          const to = this.optionSelect(choice.destinations, "– Feld –");
          rows.push({ unit, to });
          this.root.append(el("div", { className: "row" }, unit, el("span", { textContent: "nach" }), to));
        }
        return () => {
          const moves = rows.flatMap((r) => {
            const target = r.to.value === "" ? undefined : choice.destinations[Number(r.to.value)]?.target;
            return r.unit.value === "" || !target ? [] : [{ unitId: Number(r.unit.value), to: target }];
          });
          return movesTarget(moves) ?? undefined;
        };
      }
    }
  }

  /** C3c2, R-14.6: Bezahlwahl für die gewählte Einheitenkarte (nur bei Karten mit alternativen Kosten). */
  private renderPayment(builder: PlanBuilder, cardInstanceId: number, payment: Payment): void {
    const choice = paymentChoice(this.data, builder, cardInstanceId);
    if (!choice?.alt) return;
    const alt = choice.alt;
    const setPayment = (next: Payment): void => {
      this.selection = { kind: "card", cardInstanceId, payment: next };
      this.change(next.kind === "alt" && alt.sacrifice > 0 ? `Opfer wählen: genau ${alt.sacrifice}.` : "");
    };
    const mode = el("select");
    mode.append(
      el("option", { value: "normal", textContent: `normal: ${choice.normalText}`, selected: payment.kind === "normal" }),
      el("option", { value: "alt", textContent: `alternativ: ${alt.text}`, selected: payment.kind === "alt" }),
    );
    mode.addEventListener("change", () => setPayment(mode.value === "alt" ? { kind: "alt", sacrifice: [] } : NORMAL_PAYMENT));
    this.root.append(el("div", { className: "row" }, el("span", { textContent: "Bezahlen" }), mode));
    if (payment.kind !== "alt" || alt.sacrifice === 0) return;
    if (alt.candidates.length === 0) {
      this.root.append(el("p", { className: "hint", textContent: "Keine eigene Karten-Einheit zum Opfern (Anführer und Tokens zählen nicht)." }));
      return;
    }
    const list = el("div", { className: "row card-choice" }, el("span", { className: "hint", textContent: `Opfer (genau ${alt.sacrifice}):` }));
    for (const option of alt.candidates) {
      const box = el("input", { type: "checkbox", checked: payment.sacrifice.includes(option.unitId) });
      box.addEventListener("change", () => {
        const others = payment.sacrifice.filter((id) => id !== option.unitId);
        setPayment({ kind: "alt", sacrifice: box.checked ? [...others, option.unitId] : others });
      });
      list.append(el("label", {}, box, ` ${option.label}`));
    }
    this.root.append(list);
  }

  /** C3c2, R-7.5: verwundete eigene Einheit genesen (1 Gold je Stern). */
  private renderHeal(builder: PlanBuilder): void {
    const options = healOptions(this.data, builder);
    if (options.length === 0) return;
    const select = el("select");
    for (const option of options) select.append(el("option", { value: String(option.unitId), textContent: `${option.label} – ${option.cost} Gold` }));
    const go = el("button", { textContent: "Genesen" });
    go.addEventListener("click", () => {
      const reason = addHeal(builder, Number(select.value));
      this.change(reason ? `Nicht möglich: ${reasonText(reason)}` : "Genesung geplant.");
    });
    this.root.append(el("div", { className: "row" }, el("span", { textContent: "Verwundet:" }), select, go));
  }

  /** C3c2, R-7.6: Gold aus der Schatzkammer in den Rundenvorrat (in jedem Schritt). */
  private renderWithdraw(builder: PlanBuilder, view: PlayerView): void {
    const max = withdrawMax(view);
    if (max <= 0) return;
    const amount = el("input", { type: "number", min: "1", max: String(max), value: String(max), className: "amount" });
    const go = el("button", { textContent: "Entnehmen" });
    go.addEventListener("click", () => {
      const reason = addWithdraw(builder, Number(amount.value));
      this.change(reason ? `Nicht möglich: ${reasonText(reason)}` : "Entnahme geplant.");
    });
    this.root.append(
      el(
        "div",
        { className: "row", title: "Fehlt beim Bezahlen Gold im Rundenvorrat, wird ohnehin aus der Schatzkammer genommen." },
        el("span", { textContent: "Aus der Schatzkammer" }),
        amount,
        el("span", { textContent: "Gold" }),
        go,
      ),
    );
  }

  /** C3c1: Zielwahl eines Zaubers: ohne Ziel, eine Wahl aus der Liste oder eigene Karten ankreuzen (R-14.8). */
  private renderSpellTarget(builder: PlanBuilder, cardInstanceId: number, title: string, choice: TargetChoice): void {
    const go = el("button", { textContent: "Zauber legen" });
    const done = (reason: RejectionReason | null): void => {
      if (!reason) this.spellCard = null;
      this.change(reason ? `Nicht möglich: ${reasonText(reason)}` : "Zauber gelegt.");
    };
    const row = el("div", { className: "row" }, el("span", { textContent: title }));
    switch (choice.kind) {
      case "none":
        row.append(el("span", { className: "hint", textContent: "ohne Ziel" }), go);
        go.addEventListener("click", () => done(addSpell(this.data, builder, cardInstanceId, { kind: "none" })));
        this.root.append(row);
        return;
      case "single": {
        if (choice.options.length === 0) {
          row.append(el("span", { className: "hint", textContent: "kein gültiges Ziel" }));
          this.root.append(row);
          return;
        }
        const select = el("select");
        const groups = new Map<string, HTMLOptGroupElement>();
        for (const [i, option] of choice.options.entries()) {
          const node = el("option", { value: String(i), textContent: option.label });
          if (option.group) {
            let group = groups.get(option.group);
            if (!group) {
              group = el("optgroup", { label: option.group });
              groups.set(option.group, group);
              select.append(group);
            }
            group.append(node);
          } else select.append(node);
        }
        go.addEventListener("click", () => {
          const option = choice.options[Number(select.value)];
          if (option) done(addSpell(this.data, builder, cardInstanceId, option.target));
        });
        row.append(el("span", { textContent: "Ziel" }), select, go);
        this.root.append(row);
        return;
      }
      case "ownCards": {
        const boxes: { box: HTMLInputElement; id: number }[] = [];
        const list = el("div", { className: "row card-choice" });
        for (const card of choice.cards) {
          const box = el("input", { type: "checkbox" });
          boxes.push({ box, id: card.instanceId });
          list.append(el("label", {}, box, ` ${card.name} (${card.from === "deck" ? "Deck" : "Ablage"})`));
        }
        go.addEventListener("click", () => {
          const ids = boxes.filter((b) => b.box.checked).map((b) => b.id);
          done(addSpell(this.data, builder, cardInstanceId, { kind: "ownCards", cardInstanceIds: ids }));
        });
        row.append(el("span", { className: "hint", textContent: `bis zu ${choice.max} Karten entfernen (auch keine)` }), go);
        this.root.append(row);
        this.root.append(choice.cards.length > 0 ? list : el("p", { className: "hint", textContent: "Deck und Ablagestapel sind leer." }));
        return;
      }
    }
  }

  private renderPosition(builder: PlanBuilder, view: PlayerView): void {
    this.renderAbility(builder);
    const units = builder.movableUnits();
    if (units.length === 0) {
      this.root.append(el("p", { className: "hint", textContent: "Keine Einheit zum Bewegen." }));
      return;
    }
    const unitSelect = el("select");
    for (const unit of units) unitSelect.append(el("option", { value: String(unit.id), textContent: unitOptionText(this.data, unit) }));
    const locations = builder.freeLocations();
    const select = locationSelect(this.data, view, locations);
    const go = el("button", { textContent: "Bewegen" });
    go.addEventListener("click", () => {
      const to = selectedLocation(select, locations);
      if (to) this.add({ type: "moveUnit", unitId: Number(unitSelect.value), to });
    });
    this.root.append(el("div", { className: "row" }, unitSelect, el("span", { textContent: "nach" }), select, go));
    this.root.append(
      el("p", {
        className: "hint",
        textContent: "Auf dem Brett: eigene Einheit anklicken und dann ein hervorgehobenes Feld, oder die Einheit direkt dorthin ziehen. Neu ausgespielte Einheiten lassen sich genauso umstellen.",
      }),
    );
  }

  /** G1f: kompakte Liste „Geplant“, nach Schritten gruppiert; gleiche Aktionen zusammengefasst („×2“). */
  private renderList(builder: PlanBuilder): void {
    const before = this.before;
    if (!before) return;
    const groups = plannedGroups(this.data, before, builder.entries());
    const box = el("div", { className: "plan-list" });
    box.setAttribute("aria-label", "Geplant");
    box.append(el("span", { className: "plan-list-title", textContent: groups.length > 0 ? "Geplant" : "Noch nichts geplant." }));
    for (const group of groups) {
      const row = el("div", { className: "plan-group" }, el("span", { className: "plan-group-name", textContent: `${group.number} ${group.name}` }));
      row.dataset["step"] = group.step;
      for (const item of group.items) {
        const remove = el("button", { textContent: "×", title: "Aktion entfernen", className: "small" });
        remove.addEventListener("click", () => {
          builder.remove(item.section, removalIndex(item));
          this.change();
        });
        const chip = el("span", { className: `plan-item${item.rejected ? " rejected-item" : ""}` }, plannedItemText(item));
        if (item.rejected) {
          chip.title = `Wird abgelehnt: ${item.rejected}`;
          chip.append(el("span", { className: "rejected", textContent: ` – wird abgelehnt: ${item.rejected}` }));
        }
        chip.append(remove);
        row.append(chip);
      }
      box.append(row);
    }
    this.root.append(box);
  }
}
