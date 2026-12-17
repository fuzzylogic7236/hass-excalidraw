import { convertToExcalidrawElements } from "@excalidraw/excalidraw";
import type { ExcalidrawElementSkeleton } from "@excalidraw/excalidraw/data/transform";
import { defaults, readScene, type Entity, type States } from "./model";

function entity(
  entity_id: string,
  friendly_name: string,
  state: string,
  unit_of_measurement?: string,
): Entity {
  return {
    entity_id,
    state,
    attributes: { friendly_name, unit_of_measurement },
  };
}

export const examples: Entity[] = [
  entity("light.kitchen", "Kitchen", "on"),
  entity("light.living_room", "Living room", "on"),
  entity("light.bedroom", "Bedroom", "off"),
  entity("light.office", "Office", "off"),
  entity("binary_sensor.front_door", "Front door", "off"),
  entity("sensor.temperature", "Temperature", "22", "°C"),
  entity("sensor.co2", "CO₂", "612", "ppm"),
];
export const initialStates: States = Object.fromEntries(
  examples.map((e) => [e.entity_id, e]),
);

// Build the example with real, editable Excalidraw elements. No raster backdrop.
export function example() {
  const shapes: ExcalidrawElementSkeleton[] = [];
  const ink = "#343650";
  const soft = "#777d9b";
  const common = {
    strokeColor: soft,
    strokeWidth: 1.6,
    roughness: 0.85,
    fillStyle: "solid" as const,
  };
  function box(
    x: number,
    y: number,
    width: number,
    height: number,
    backgroundColor = "#ffffff",
    strokeColor = soft,
  ) {
    shapes.push({
      type: "rectangle",
      ...common,
      x,
      y,
      width,
      height,
      strokeColor,
      backgroundColor,
      roundness: { type: 3 },
    });
  }
  function circle(
    x: number,
    y: number,
    r: number,
    backgroundColor: string,
    strokeColor = soft,
  ) {
    shapes.push({
      type: "ellipse",
      ...common,
      x: x - r,
      y: y - r,
      width: 2 * r,
      height: 2 * r,
      backgroundColor,
      strokeColor,
    });
  }
  function line(
    x: number,
    y: number,
    dx: number,
    dy: number,
    strokeWidth = 2,
    strokeColor = soft,
  ) {
    shapes.push({
      type: "line",
      ...common,
      x,
      y,
      points: [
        [0, 0],
        [dx, dy],
      ],
      strokeWidth,
      strokeColor,
    });
  }
  function text(
    x: number,
    y: number,
    label: string,
    fontSize = 25,
    id?: string,
  ) {
    shapes.push({
      type: "text",
      x,
      y,
      text: label,
      fontSize,
      strokeColor: id ? "#5852bc" : ink,
      fontFamily: 5,
      customData: id ? { hass: defaults(id) } : undefined,
    });
  }
  function bulb(x: number, y: number, entity: string) {
    const hass = {
      ...defaults(entity),
      tap_action: "toggle",
      inactive: "#eff0f7",
    };
    shapes.push({
      type: "ellipse",
      ...common,
      x: x - 26,
      y: y - 26,
      width: 52,
      height: 52,
      strokeWidth: 2.5,
      strokeColor: ink,
      backgroundColor:
        initialStates[entity]?.state === "on" ? hass.active : hass.inactive,
      customData: { hass },
    });
    line(x - 7, y, 5, 13, 2, ink);
    line(x + 7, y, -5, 13, 2, ink);
    line(x - 9, y + 27, 18, 0, 4, ink);
    line(x - 6, y + 33, 12, 0, 3, ink);
  }
  function plant(x: number, y: number) {
    circle(x, y, 21, "#fff2de");
    for (const [dx, dy] of [
      [-13, 1],
      [0, -11],
      [13, 1],
      [3, 11],
    ])
      circle(x + dx, y + dy, 10, "#c0e4cb", "#52816b");
  }
  // Exterior and interior walls, window openings and doors.
  shapes.push({
    type: "rectangle",
    ...common,
    x: 0,
    y: 0,
    width: 880,
    height: 550,
    backgroundColor: "#ffffff",
    strokeWidth: 4.5,
    strokeColor: ink,
  });
  for (const x of [112, 514, 705]) {
    box(x, -5, 85, 10, "#d8f3fc", ink);
    line(x, 0, 85, 0, 1, ink);
  }
  for (const x of [176, 684]) box(x, 545, 96, 10, "#d8f3fc", ink);
  line(350, 0, 0, 210, 4, ink);
  line(0, 290, 350, 0, 4, ink);
  line(560, 290, 320, 0, 4, ink);
  line(350, 368, 0, 182, 4, ink);
  line(560, 368, 0, 182, 4, ink);
  line(350, 290, -54, 54);
  line(560, 290, 54, 54);
  // Counter, cooktop, sink and breakfast table.
  box(14, 16, 74, 254, "#f2f3f8");
  box(23, 34, 55, 78);
  for (const x of [38, 62])
    for (const y of [55, 90]) circle(x, y, 9, "#eceff5");
  box(26, 174, 48, 64, "#e1f2fc");
  line(19, 208, 25, 0, 4);
  circle(277, 219, 37, "#faecd7");
  box(226, 207, 16, 27, "#fff4e4");
  box(312, 207, 16, 27, "#fff4e4");
  text(155, 45, "Kitchen");
  bulb(197, 123, "light.kitchen");
  // Living room, L-shaped sofa and a coffee table.
  plant(402, 47);
  box(676, 32, 172, 74, "#dddafa");
  box(782, 96, 66, 103, "#dddafa");
  for (const x of [685, 736, 787]) box(x, 51, 49, 48, "#eeeaff");
  box(791, 104, 46, 76, "#eeeaff");
  box(678, 145, 67, 77, "#f9e8d3");
  circle(701, 165, 7, "#ffffff");
  plant(832, 245);
  text(477, 47, "Living room");
  bulb(546, 132, "light.living_room");
  text(470, 222, "22 °C", 24, "sensor.temperature");
  text(548, 222, "·", 24);
  text(570, 222, "612 ppm", 24, "sensor.co2");
  // Bedroom.
  box(24, 319, 135, 198, "#f2f3f8");
  box(33, 330, 54, 36);
  box(94, 330, 54, 36);
  box(24, 376, 135, 141, "#d5edfa");
  line(27, 400, 129, 0);
  text(199, 369, "Bedroom");
  bulb(247, 453, "light.bedroom");
  plant(309, 509);
  // Entry contact and study.
  text(418, 377, "Entry");
  text(393, 450, "Front door", 22);
  const door = {
    ...defaults("binary_sensor.front_door"),
    active: "#ff9275",
    inactive: "#92dfbf",
  };
  shapes.push({
    type: "rectangle",
    ...common,
    x: 399,
    y: 493,
    width: 110,
    height: 45,
    strokeColor: ink,
    backgroundColor: door.inactive,
    roundness: { type: 3 },
    customData: { hass: door },
  });
  line(413, 508, 12, 0, 3, ink);
  box(784, 311, 76, 199, "#faecd7");
  box(806, 357, 32, 99);
  box(789, 373, 11, 69, "#eeeaff");
  circle(753, 407, 21, "#e4e4f6");
  plant(833, 334);
  text(625, 365, "Office");
  bulb(655, 450, "light.office");

  return readScene({
    type: "excalidraw",
    elements: convertToExcalidrawElements(
      shapes.map((shape, i) => ({ ...shape, seed: 1007 + i * 33593 })),
    ),
  });
}
