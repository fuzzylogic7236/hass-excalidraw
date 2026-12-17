# Excalidraw for Home Assistant

Draw a floor plan or system diagram, connect its elements to Home Assistant entities and use the drawing as a dashboard card. This first version runs in the browser. It needs no custom Python component or access token.

![Interactive floor plan with simulated lights, a door contact and room sensors](docs/demo.png)

## Install the dashboard card

1. Extract `hass-excalidraw-0.1.0.zip` into `/config/www/` on Home Assistant. Check that `/config/www/hass-excalidraw/hass-excalidraw.js`, `index.html`, `assets/` and `fonts/` are together. The module loads its editor and drawing code from this folder.
2. Register `/local/hass-excalidraw/hass-excalidraw.js?v=0.1.0` as a **JavaScript module** in dashboard resources. Use the same origin as the dashboard. Reload the browser.
3. Edit a dashboard and add the **Excalidraw** card. Select **Open drawing editor**.
4. Draw a shape, open an existing `.excalidraw` file, or choose **Load sample floor plan** with nothing selected.
5. Select a single element. Search for an entity by name or ID. To replace a sample ID, click the current entity in the inspector and choose your own. Repeat for each binding.
6. Use **Live** to check the current values. Press **Apply**, then **Save** in Home Assistant. Actions become available on the saved card.

If you use YAML, start with this card and open the visual editor to create the drawing.

```yaml
type: custom:hass-excalidraw
title: Ground floor
```

The drawing lives in the card's `scene` property. **Download drawing** exports a portable copy. Keep private drawings out of the public resource folder. Exported files include the entity IDs you assigned.

## How bindings work

| Element | Behavior in Live mode |
| --- | --- |
| Rectangle, ellipse or diamond | Uses a solid fill with active and inactive colors. |
| Line, arrow or freehand stroke | Changes color with the entity. |
| Text | Replaces the placeholder with the formatted value and unit. Leave room for the longest expected value. |

A numeric threshold is inclusive. With no threshold, active states include `on`, `open`, `playing`, `home`, `active`, `detected` and `locked`. Missing or unavailable entities use a muted display and cannot be toggled.

**Show more info** is the default. **Toggle** is available for lights, switches, fans and input booleans. **No action** makes the binding display-only. Review imported bindings before saving. A drawing can carry toggle actions. The built-in sample defaults to more-info actions in the Home Assistant editor.

Bindings are stored in each element's `customData.hass` field. A sample binding for a light looks like this.

```json
{
  "entity": "light.kitchen",
  "tap_action": "toggle",
  "active": "#ffda70",
  "inactive": "#eff0f7"
}
```

## Try the simulator

Open `/local/hass-excalidraw/index.html` directly after installation, or run the development server below. Tap a light or change the simulated temperature. **Save** in this standalone mode stores the scene in the current browser. Use **Download drawing** and **Open drawing** to transfer it to the card. The simulator never calls Home Assistant.

## Build and test

Use Node.js 22.13 or newer with npm. Run commands from the repository root.

```sh
npm ci
npm run dev
```

```sh
npm test
npm run package
npx playwright install chromium
npm run test:browser
```

The package command type-checks the project, builds `dist/` and produces a versioned installation ZIP. You can also copy all of `dist/` into `/config/www/hass-excalidraw/`. Run `npm run preview` to serve the production build locally. The browser tests use the production build and a simulated dashboard host. They exercise the nested resource path, editor callbacks, service calls, preview protection, saving, and import/export on a narrow screen.

## Current scope

- Supported drawings use shapes, arrows, lines, freehand strokes and text. Images, frames and embedded content are unsupported. Hyperlinks are removed on import.
- The editor uses a same-origin iframe. A reverse proxy that blocks framing can prevent it from opening.
- This is a manually installed frontend card. There is no HACS installer, sidebar panel, history playback or automation editor in this version.
- A real Home Assistant instance still needs an installation smoke test. The automated tests use simulated entities.
