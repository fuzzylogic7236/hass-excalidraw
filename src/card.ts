import {
  CARD,
  canToggle,
  emptyScene,
  readScene,
  status,
  type Binding,
  type Config,
  type Hass,
} from "./model";
import { CardEditor } from "./editor";
import type { Drawing } from "./render";
import css from "./card.css?inline";

const base = import.meta.env.DEV
  ? new URL("../", import.meta.url).href
  : new URL(".", import.meta.url).href;

export class ExcalidrawCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement(CARD + "-editor");
  }
  static getStubConfig() {
    return { type: "custom:" + CARD, scene: emptyScene() };
  }
  private readonly root = this.attachShadow({ mode: "open" });
  private readonly art = document.createElement("div");
  private readonly titleEl = document.createElement("h2");
  private readonly error = document.createElement("p");
  private drawing?: Drawing;
  private current?: Hass;
  private isPreview = false;
  private revision = 0;
  private pending = new Set<string>();

  constructor() {
    super();
    const style = document.createElement("style");
    style.textContent = css;
    const card = document.createElement("ha-card");
    this.error.setAttribute("role", "alert");
    card.append(this.titleEl, this.art, this.error);
    this.root.append(style, card);
  }

  setConfig(config: Config) {
    const scene = readScene(config.scene ?? emptyScene());
    const revision = ++this.revision;
    this.titleEl.hidden = !config.title;
    this.titleEl.textContent = config.title ?? "";
    this.error.textContent = "";
    this.drawing = undefined;
    const message = document.createElement("p");
    this.art.replaceChildren(message);
    if (!scene.elements.length) {
      message.textContent =
        "Open the card editor to draw or import an Excalidraw scene.";
      return;
    }
    message.textContent = "Loading drawing…";
    void import("./render")
      .then(({ draw }) => draw(scene, base, (b) => this.activate(b)))
      .then((drawing) => {
        if (this.revision !== revision) return;
        this.drawing = drawing;
        this.refresh();
        this.art.replaceChildren(drawing.svg);
      })
      .catch((error) => {
        if (this.revision === revision)
          message.textContent = "Unable to display drawing. " + error.message;
      });
  }

  set hass(hass: Hass) {
    this.current = hass;
    this.refresh();
  }
  set preview(preview: boolean) {
    this.isPreview = preview;
    this.refresh();
  }
  private refresh() {
    if (this.current) this.drawing?.update(this.current, this.isPreview);
  }

  private async activate(binding: Binding) {
    const id = binding.entity;
    const hass = this.current;
    const entity = hass?.states[id];
    if (!hass || !entity || this.isPreview || this.pending.has(id)) return;
    this.error.textContent = "";
    if (binding.tap_action === "more-info") {
      this.dispatchEvent(
        new CustomEvent("hass-more-info", {
          detail: { entityId: id },
          bubbles: true,
          composed: true,
        }),
      );
    } else if (
      binding.tap_action === "toggle" &&
      canToggle(id) &&
      !status(binding, entity).missing
    ) {
      this.pending.add(id);
      try {
        await hass.callService(id.split(".")[0], "toggle", { entity_id: id });
      } catch {
        this.error.textContent =
          "Could not toggle " + id + ". Check the entity and your permissions.";
      } finally {
        this.pending.delete(id);
      }
    }
  }

  getCardSize() {
    return this.offsetHeight ? Math.ceil(this.offsetHeight / 50) : 5;
  }
  getGridOptions() {
    return { columns: 12, min_columns: 3, rows: "auto" };
  }
}

if (!customElements.get(CARD)) {
  customElements.define(CARD + "-editor", CardEditor);
  customElements.define(CARD, ExcalidrawCard);
  const win = window as Window & { customCards?: object[] };
  (win.customCards ??= []).push({
    type: CARD,
    name: "Excalidraw",
    description:
      "Draw a dashboard and connect shapes to Home Assistant entities.",
  });
}
