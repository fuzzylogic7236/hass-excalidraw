import { createRoot } from "react-dom/client";
import type { EditorSession } from "./model";

const root = createRoot(document.getElementById("root")!);
const frame = window.frameElement as
  (HTMLElement & { drawingSession?: EditorSession }) | null;
const session = frame?.drawingSession;
if (location.search === "?editor" && !session) {
  root.render(
    "Open this editor from a Home Assistant card on the same origin.",
  );
} else {
  Object.assign(window, {
    EXCALIDRAW_ASSET_PATH: new URL(".", location.href).href,
  });
  root.render(
    <div style={{ padding: 24, fontFamily: "system-ui" }}>
      Opening Excalidraw…
    </div>,
  );
  import("./StudioApp")
    .then(({ StudioApp }) => root.render(<StudioApp session={session} />))
    .catch((error) => root.render("Cannot load the editor. " + error.message));
}
