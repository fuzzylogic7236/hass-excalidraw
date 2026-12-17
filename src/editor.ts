import {
  emptyScene,
  readScene,
  type Config,
  type EditorSession,
  type Hass,
} from "./model";

export class CardEditor extends HTMLElement {
  private config!: Config;
  private session?: EditorSession;
  private current?: Hass;
  private readonly summary = document.createElement("p");
  private readonly dialog = document.createElement("dialog");
  private readonly input = document.createElement("input");

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = `
      :host { display:block; padding:12px 0 }
      input,button { padding:12px; border-radius:8px; font:inherit }
      input { display:block; width:100%; box-sizing:border-box; margin-top:6px; background:transparent; color:inherit; border:1px solid var(--divider-color,#999) }
      button { border:0; background:var(--primary-color,#6457c8); color:var(--text-primary-color,white); cursor:pointer }
      dialog { border:none; padding:0; width:100vw; max-width:none; height:100dvh; max-height:none; background:white }
      iframe { display:block; width:100%; height:100%; border:0 }
    `;
    const label = document.createElement("label");
    label.textContent = "Title (optional)";
    label.append(this.input);
    this.input.addEventListener("change", () =>
      this.change({ title: this.input.value }),
    );
    const edit = document.createElement("button");
    edit.textContent = "Open drawing editor";
    edit.onclick = () => this.open();
    this.dialog.onclose = () => {
      this.dialog.replaceChildren();
      this.session = undefined;
    };
    root.append(style, label, this.summary, edit, this.dialog);
  }
  setConfig(config: Config) {
    this.config = config;
    this.input.value = config.title ?? "";
    this.summary.textContent =
      (config.scene?.elements.length || 0) + " drawing elements";
  }
  set hass(hass: Hass) {
    this.current = hass;
    this.session?.refresh?.(hass.states);
  }
  private change(patch: Partial<Config>) {
    this.setConfig({ ...this.config, ...patch });
    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config: this.config },
        bubbles: true,
        composed: true,
      }),
    );
  }
  private open() {
    // Same-origin iframe isolates Excalidraw CSS, portals and keyboard shortcuts.
    const frame = document.createElement("iframe");
    frame.title = "Excalidraw editor";
    this.session = {
      scene: structuredClone(readScene(this.config.scene ?? emptyScene())),
      states: this.current?.states ?? {},
      apply: (scene) => {
        this.dialog.close();
        this.change({ scene: structuredClone(scene) });
      },
      cancel: () => this.dialog.close(),
    };
    Object.assign(frame, { drawingSession: this.session });
    const base = import.meta.env.DEV
      ? new URL("../", import.meta.url)
      : new URL(".", import.meta.url);
    frame.src = new URL("index.html?editor", base).href;
    this.dialog.replaceChildren(frame);
    this.dialog.showModal();
  }
}
