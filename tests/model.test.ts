import { describe, expect, it } from "vitest";
import {
  canToggle,
  defaults,
  readBinding,
  readScene,
  status,
  type Binding,
} from "../src/model";

const temperature = {
  entity_id: "sensor.room",
  state: "18",
  attributes: { unit_of_measurement: "°C" },
};
const binding = { ...defaults("sensor.room"), threshold: 18 };
const shape = {
  id: "desk",
  type: "rectangle",
  x: 10,
  y: 20,
  width: 110,
  height: 40,
};

describe("live state mapping", () => {
  it("uses inclusive thresholds, honors zero and formats units", () => {
    expect(status(binding, temperature)).toMatchObject({
      active: true,
      value: "18 °C",
    });
    expect(
      status({ ...binding, threshold: 0 }, { ...temperature, state: "-1" })
        .active,
    ).toBe(false);
    expect(
      status({ ...binding, threshold: 0 }, { ...temperature, state: "0" })
        .active,
    ).toBe(true);
    expect(status(binding, temperature, () => "64.4 °F").value).toBe("64.4 °F");
  });
  it("distinguishes missing, unknown, unavailable, on and off", () => {
    const b = defaults("switch.test");
    expect(status(b).value).toBe("Missing");
    for (const state of ["unknown", "unavailable"]) {
      expect(status(b, { ...temperature, state }).missing).toBe(true);
    }
    expect(status(b, { ...temperature, state: "on" }).color).toBe(b.active);
    expect(status(b, { ...temperature, state: "off" }).color).toBe(b.inactive);
  });
  it("restricts toggle targets", () => {
    for (const id of [
      "fan.desk",
      "light.kitchen",
      "input_boolean.bed",
      "switch.office",
    ])
      expect(canToggle(id)).toBe(true);
    for (const id of [
      "lock.front",
      "cover.garage",
      "sensor.temp",
      "switch.*",
      "switch.a,b",
      "script.all",
    ])
      expect(canToggle(id)).toBe(false);
  });
});

describe("portable drawings", () => {
  const scene = (hass: Partial<Binding>) =>
    readScene({
      type: "excalidraw",
      elements: [
        {
          ...shape,
          link: "https://example.invalid/",
          customData: { hass, other: 42 },
        },
        { ...shape, id: "deleted", isDeleted: true },
      ],
    });
  it("keeps bindings and third-party metadata without links or deleted shapes", () => {
    const data = scene(binding);
    expect(data.elements).toHaveLength(1);
    expect(data.elements[0].link).toBeNull();
    expect(data.elements[0].customData?.other).toBe(42);
    expect(
      readBinding(readScene(JSON.parse(JSON.stringify(data))).elements[0]),
    ).toEqual(binding);
  });
  it("won't run arbitrary services or trust arbitrary paint", () => {
    const el = scene({
      ...binding,
      active: "url(https://example.invalid/)",
      tap_action: "toggle",
    }).elements[0];
    expect(readBinding(el)).toMatchObject({
      active: binding.active,
      tap_action: "more-info",
    });
    expect(() =>
      readScene({
        type: "excalidraw",
        elements: [{ ...shape, strokeColor: "url(x)" }],
      }),
    ).toThrow();
    expect(() => scene({ entity: "bad id" })).toThrow();
  });
  it("rejects malformed and unsupported content", () => {
    expect(() => readScene(null)).toThrow();
    for (const elements of [
      [null],
      [shape, shape],
      [{ ...shape, type: "iframe" }],
      [{ ...shape, type: "image" }],
    ]) {
      expect(() => readScene({ type: "excalidraw", elements })).toThrow();
    }
  });
});
