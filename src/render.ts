import { exportToSvg, getNonDeletedElements } from "@excalidraw/excalidraw";
import {
  isShape,
  readBinding,
  status,
  type Binding,
  type Hass,
  type Scene,
} from "./model";

declare const __DRAWING_FONTS__: string[];
const NS = "http://www.w3.org/2000/svg";
const marker = "https://binding.invalid/";
const names: Record<string, string> = {
  ComicShanns: "Comic Shanns",
  Lilita: "Lilita One",
  Liberation: "Liberation Sans",
};

let fontsReady = false;
function registerFonts(base: string) {
  if (fontsReady) return;
  // Namespace SVG fonts so loading a card doesn't change the dashboard's fonts.
  for (const file of __DRAWING_FONTS__) {
    const family = file.split("/")[0];
    const url = new URL("fonts/" + file, base);
    document.fonts.add(
      new FontFace(
        "HA-" + (names[family] || family),
        'url("' + url.href + '")',
      ),
    );
  }
  fontsReady = true;
}

export type Drawing = {
  svg: SVGSVGElement;
  update: (hass: Hass, preview: boolean) => void;
};

// Excalidraw omits element IDs from normal exports. Supply temporary links to
// identify the corresponding groups, then discard every link before mounting.
export async function draw(
  scene: Scene,
  base: string,
  activate: (binding: Binding) => void,
): Promise<Drawing> {
  registerFonts(base);
  const bindings: Binding[] = [];
  const elements = getNonDeletedElements(scene.elements).map((el) => {
    const binding = readBinding(el);
    if (!binding) return el;
    const link = marker + (bindings.push(binding) - 1);
    return isShape(el.type)
      ? {
          ...el,
          link,
          backgroundColor: binding.inactive,
          fillStyle: "solid" as const,
        }
      : { ...el, link };
  });
  const svg = await exportToSvg({
    elements,
    files: null,
    skipInliningFonts: true,
    exportPadding: 24,
    appState: {
      ...scene.appState,
      exportBackground: true,
      exportEmbedScene: false,
    },
  });
  for (const text of svg.querySelectorAll("text")) {
    const family = text.getAttribute("font-family")?.split(",")[0];
    if (family && family !== "Helvetica")
      text.style.fontFamily = '"HA-' + family + '", sans-serif';
  }
  const updates: Drawing["update"][] = [];
  for (const link of svg.querySelectorAll("a")) {
    const href = link.getAttribute("href") || "";
    const binding = bindings[Number(href.slice(marker.length))];
    if (!binding || !href.startsWith(marker))
      throw new Error("Unrecognized drawing link");
    const group = document.createElementNS(NS, "g");
    const title = document.createElementNS(NS, "title");
    group.append(title, ...link.childNodes);
    link.replaceWith(group);
    group.dataset.entity = binding.entity;
    const labels = group.querySelectorAll("text");
    const fills = group.querySelectorAll('path[fill]:not([fill="none"])');
    const strokes = group.querySelectorAll('path[stroke]:not([stroke="none"])');
    labels.forEach((line, index) => {
      if (index) line.remove();
    });
    let enabled = false;
    group.addEventListener("click", () => {
      if (enabled) activate(binding);
    });
    group.addEventListener("keydown", (event) => {
      if (
        enabled &&
        !event.repeat &&
        (event.key === "Enter" || event.key === " ")
      ) {
        event.preventDefault();
        activate(binding);
      }
    });
    let previous: string | undefined;
    updates.push((hass, preview) => {
      const entity = hass.states[binding.entity];
      const current = status(
        binding,
        entity,
        hass.formatEntityState?.bind(hass),
      );
      enabled =
        !preview &&
        binding.tap_action !== "none" &&
        !!entity &&
        !(binding.tap_action === "toggle" && current.missing);
      const key = JSON.stringify([
        current.name,
        current.value,
        current.color,
        current.missing,
        enabled,
      ]);
      if (previous === key) return;
      previous = key;
      const label = current.name + " · " + current.value;
      title.textContent = label;
      group.setAttribute("aria-label", label);
      group.setAttribute("role", enabled ? "button" : "img");
      group.classList.toggle("missing", current.missing);
      if (enabled) group.setAttribute("tabindex", "0");
      else group.removeAttribute("tabindex");
      if (labels.length) {
        labels[0].textContent = current.value;
        labels[0].setAttribute("opacity", current.missing ? "0.6" : "1");
      }
      fills.forEach((path) => path.setAttribute("fill", current.color));
      if (!fills.length && !labels.length)
        strokes.forEach((path) => path.setAttribute("stroke", current.color));
    });
  }
  return {
    svg,
    update: (hass, preview) =>
      updates.forEach((update) => update(hass, preview)),
  };
}
