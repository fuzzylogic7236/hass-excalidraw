import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";

export type Entity = {
  entity_id: string;
  state: string;
  attributes: { friendly_name?: string; unit_of_measurement?: string };
};
export type States = Record<string, Entity | undefined>;
export interface Hass {
  states: States;
  formatEntityState?: (state: Entity) => string;
  callService: (
    domain: string,
    service: string,
    data: { entity_id: string },
  ) => Promise<unknown>;
}

export type Binding = {
  entity: string;
  tap_action: "more-info" | "toggle" | "none";
  active: string;
  inactive: string;
  threshold?: number;
};
export type Scene = {
  type: "excalidraw";
  version: 2;
  elements: readonly ExcalidrawElement[];
  appState: { viewBackgroundColor: string };
};
export type Config = {
  type: string;
  scene?: Scene;
  title?: string;
};
export interface EditorSession {
  scene: Scene;
  states: States;
  apply: (scene: Scene) => void;
  cancel: () => void;
  refresh?: (states: States) => void;
}

export const CARD = "hass-excalidraw";
export const supported = [
  "rectangle",
  "diamond",
  "ellipse",
  "text",
  "line",
  "arrow",
  "freedraw",
];
export const isShape = (type: string) =>
  ["rectangle", "diamond", "ellipse"].includes(type);
export const canToggle = (id: string) =>
  /^(light|switch|fan|input_boolean)\.[a-z0-9_]+$/.test(id);
const isColor = (value: unknown): value is string =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);

export function defaults(entity: string): Binding {
  return {
    entity,
    tap_action: "more-info",
    active: "#ffda70",
    inactive: "#e3e6ee",
  };
}

export function readBinding(element: ExcalidrawElement): Binding | undefined {
  const data = element.customData?.hass;
  if (!data) return;
  if (
    typeof data.entity !== "string" ||
    !/^[a-z0-9_]+\.[a-z0-9_]+$/.test(data.entity)
  ) {
    throw new Error("Invalid entity on element " + element.id);
  }
  const binding = defaults(data.entity);
  if (
    data.tap_action === "none" ||
    (data.tap_action === "toggle" && canToggle(data.entity))
  ) {
    binding.tap_action = data.tap_action;
  }
  if (isColor(data.active)) binding.active = data.active;
  if (isColor(data.inactive)) binding.inactive = data.inactive;
  if (Number.isFinite(data.threshold)) binding.threshold = data.threshold;
  return binding;
}

export function readScene(input: unknown): Scene {
  const data = input as Partial<Scene> | null;
  if (!data || data.type !== "excalidraw" || !Array.isArray(data.elements)) {
    throw new Error("Choose an Excalidraw drawing with an elements array.");
  }
  const ids = new Set<string>();
  const elements: ExcalidrawElement[] = [];
  for (const el of data.elements) {
    if (el?.isDeleted) continue;
    if (!el || !supported.includes(el.type)) {
      throw new Error(
        "Unsupported element: " +
          (el?.type ?? "unknown") +
          ". Use shapes, lines, arrows, freehand or text.",
      );
    }
    if (
      typeof el.id !== "string" ||
      !el.id ||
      ids.has(el.id) ||
      ![el.x, el.y, el.width, el.height].every(Number.isFinite) ||
      (el.type === "text" && typeof el.text !== "string") ||
      (["line", "arrow", "freedraw"].includes(el.type) &&
        !Array.isArray(el.points))
    ) {
      throw new Error("Invalid or duplicate drawing element.");
    }
    ids.add(el.id);
    // Only inert paint values. A diagram must never introduce external SVG resources.
    for (const color of [el.strokeColor, el.backgroundColor]) {
      if (
        color != null &&
        !/^(#[a-f0-9]{3,8}|[a-z]+|rgba?\([\d., %]+\))$/i.test(color)
      ) {
        throw new Error("Unsupported paint on element " + el.id);
      }
    }
    readBinding(el);
    elements.push({ ...el, link: null });
  }
  const bg = data.appState?.viewBackgroundColor;
  return {
    type: "excalidraw",
    version: 2,
    elements,
    appState: { viewBackgroundColor: isColor(bg) ? bg : "#ffffff" },
  };
}

export const emptyScene = () => readScene({ type: "excalidraw", elements: [] });

export function status(
  binding: Binding,
  entity?: Entity,
  format?: Hass["formatEntityState"],
) {
  const state = entity?.state;
  const missing =
    !entity || !state || state === "unknown" || state === "unavailable";
  const active =
    !missing &&
    (binding.threshold !== undefined
      ? Number.isFinite(Number(state)) && Number(state) >= binding.threshold
      : [
          "on",
          "open",
          "playing",
          "home",
          "active",
          "detected",
          "locked",
        ].includes(state));
  const unit = entity?.attributes.unit_of_measurement;
  const value = missing
    ? !entity
      ? "Missing"
      : state === "unknown"
        ? "Unknown"
        : "Unavailable"
    : (format?.(entity) ?? (unit ? state + " " + unit : state));
  return {
    name: entity?.attributes.friendly_name || binding.entity,
    value,
    missing,
    active,
    color: missing ? "#e4e4e7" : active ? binding.active : binding.inactive,
  };
}
