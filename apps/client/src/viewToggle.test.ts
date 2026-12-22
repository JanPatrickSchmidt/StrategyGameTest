import { describe, expect, it } from "vitest";
import { isViewToggleKey, nextViewMode, viewToggleText, type KeyPress } from "./viewToggle";

const press = (over: Partial<KeyPress>): KeyPress => ({ key: "v", ctrlKey: false, metaKey: false, altKey: false, targetTag: "BODY", targetEditable: false, ...over });

describe("G3d: Umschalten der Ansicht", () => {
  it("G3d: Start ist „Eigene Arenen“, der Knopf wechselt hin und her und nennt das Ziel", () => {
    expect(nextViewMode("own")).toBe("overview");
    expect(nextViewMode("overview")).toBe("own");
    expect(viewToggleText("own").label).toContain("Gesamtansicht");
    expect(viewToggleText("overview").label).toContain("Eigene Arenen");
    expect(viewToggleText("own").title).toContain("Taste V");
  });

  it("G3d: Taste V schaltet um, aber nicht mit Strg/Alt/Befehl und nicht beim Tippen", () => {
    expect(isViewToggleKey(press({}))).toBe(true);
    expect(isViewToggleKey(press({ key: "V" }))).toBe(true);
    expect(isViewToggleKey(press({ key: "b" }))).toBe(false);
    expect(isViewToggleKey(press({ ctrlKey: true }))).toBe(false);
    expect(isViewToggleKey(press({ metaKey: true }))).toBe(false);
    expect(isViewToggleKey(press({ altKey: true }))).toBe(false);
    expect(isViewToggleKey(press({ targetTag: "input" }))).toBe(false);
    expect(isViewToggleKey(press({ targetTag: "SELECT" }))).toBe(false);
    expect(isViewToggleKey(press({ targetTag: "DIV", targetEditable: true }))).toBe(false);
    expect(isViewToggleKey(press({ targetTag: "BUTTON" }))).toBe(true);
  });
});
