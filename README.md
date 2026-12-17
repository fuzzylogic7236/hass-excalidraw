# Excalidraw for Home Assistant

Draw a floor plan or system diagram, connect its elements to Home Assistant entities and use the drawing as a dashboard card. The card runs in the browser and uses your existing Home Assistant session.

![Interactive floor plan with simulated lights, a door contact and room sensors](docs/demo.png)

## Install through Marketplace

[Open Excalidraw in your Home Assistant Marketplace](https://my.home-assistant.io/redirect/marketplace_repository/?owner=fuzzylogic7236&repository=hass-excalidraw&category=plugin)

Use Home Assistant **2026.12.0 or newer**. This card uses the [Marketplace dashboard ZIP format](https://contributors.home-assistant.io/marketplace/guides/dashboard/).

1. Go to **Settings → Marketplace → Add from link** and connect GitHub if prompted.
2. Paste `https://github.com/fuzzylogic7236/hass-excalidraw` and choose **Add**. If asked for a type, choose **Dashboard**.
3. Open **Excalidraw for Home Assistant**, install the latest release and reload the browser. Marketplace registers the JavaScript module automatically. If you manage resources in YAML, use the resource URL in the install dialog.

Marketplace installs the card under `/config/www/community/hass-excalidraw/`. Updates appear under **Settings → Updates**. If you previously installed it manually, remove the old dashboard resource entry so only one copy loads. Your drawings stay in the card configurations.

## Install manually

1. Download [hass-excalidraw.zip](https://github.com/fuzzylogic7236/hass-excalidraw/releases/latest/download/hass-excalidraw.zip) from the latest release. The GitHub source archives contain unbuilt code.
2. Extract the ZIP into `/config/www/`. Check that `/config/www/hass-excalidraw/` contains `hass-excalidraw.js`, `index.html`, `assets/` and `fonts/` together.
3. Register `/local/hass-excalidraw/hass-excalidraw.js?v=0.1.1` as a **JavaScript module** in dashboard resources. Update the version in the URL when replacing the files. Reload the browser.

## Create a drawing

1. Edit a dashboard and add the **Excalidraw** card. Select **Open drawing editor**.
2. Draw a shape, open an existing `.excalidraw` file, or choose **Load sample floor plan** with nothing selected.
3. Select a single element. Search for an entity by name or ID. To replace a sample ID, click the current entity in the inspector and choose your own. Repeat for each binding.
4. Use **Live** to check the current values. Press **Apply**, then **Save** in Home Assistant. Actions become available on the saved card.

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

Open `/local/community/hass-excalidraw/index.html` after a Marketplace install or `/local/hass-excalidraw/index.html` after a manual install. You can also run the development server below. Tap a light or change the simulated temperature. **Save** in this standalone mode stores the scene in the current browser. Use **Download drawing** and **Open drawing** to transfer it to the card. The simulator never calls Home Assistant.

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

The package command type-checks the project, builds `dist/`, checks `hacs.json` and produces `hass-excalidraw.zip`. Run it before browser tests. Run `npm run preview` to serve the production build locally. The browser tests use the actual ZIP and a simulated dashboard host. They exercise the Marketplace resource path, editor callbacks, service calls, preview protection, saving, and import/export on a narrow screen.

## Publish a release

[GitHub Actions](https://github.com/fuzzylogic7236/hass-excalidraw/actions/workflows/release.yml) checks pull requests and pushes to `main`. A pushed stable tag matching `vMAJOR.MINOR.PATCH` and the package version runs the same checks, then publishes a GitHub release with the exact ZIP that passed the browser tests. Only the release job has permission to write to the repository.

From a clean, up-to-date `main` branch, use the following commands for a patch release. Use `minor` or `major` in place of `patch` when appropriate.

```sh
npm version patch
git push --atomic origin main --follow-tags
```

Keep the asset name `hass-excalidraw.zip` the same across releases. Marketplace matches it to the `hass-excalidraw.js` entry in `hacs.json` and takes the version from the published release tag.

## Current scope

- Supported drawings use shapes, arrows, lines, freehand strokes and text. Images, frames and embedded content are unsupported. Hyperlinks are removed on import.
- The editor uses a same-origin iframe. A reverse proxy that blocks framing can prevent it from opening.
- This is a dashboard card. There is no sidebar panel, history playback or automation editor in this version.
- A real Home Assistant instance still needs an installation smoke test. The automated tests use simulated entities.
