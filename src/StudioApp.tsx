import { useCallback, useEffect, useRef, useState } from "react";
import {
  CaptureUpdateAction,
  Excalidraw,
  newElementWith,
} from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI as API } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import {
  Check,
  Download,
  Eye,
  FilePlus2,
  FolderOpen,
  House,
  Maximize,
  Pencil,
  Save,
  X,
  Map,
} from "lucide-react";
import {
  emptyScene,
  readScene,
  type Binding,
  type EditorSession,
  type Scene,
  type States,
} from "./model";
import { example, initialStates } from "./example";
import { Inspector } from "./Inspector";
import { Live, Readings } from "./Live";
import "@excalidraw/excalidraw/index.css";
import "./studio.css";

const storage = "hass-excalidraw.demo.v1";
function loadDemo() {
  try {
    const saved = localStorage.getItem(storage);
    if (saved) return readScene(JSON.parse(saved));
  } catch {
    /* Storage may be unavailable. Download remains available. */
  }
  return example();
}

export function StudioApp({ session }: { session?: EditorSession }) {
  const [scene, setScene] = useState<Scene>(() => session?.scene ?? loadDemo());
  const [revision, setRevision] = useState(0);
  const [states, setStates] = useState<States>(
    session?.states ?? initialStates,
  );
  const [live, setLive] = useState(!session && !!scene.elements.length);
  const [editingStarted, setEditingStarted] = useState(!live);
  const [selection, setSelection] = useState<ExcalidrawElement>();
  const [bound, setBound] = useState<ExcalidrawElement[]>([]);
  const [notice, setNotice] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const api = useRef<API>();
  const fit = useCallback(() => {
    if (api.current?.getSceneElements().length) {
      api.current.scrollToContent(undefined, {
        fitToViewport: true,
        viewportZoomFactor: 0.76,
        maxZoom: 1.25,
      });
    }
  }, []);
  useEffect(() => {
    if (!session) return;
    session.refresh = setStates;
    return () => {
      delete session.refresh;
    };
  }, [session]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5500);
    return () => clearTimeout(timer);
  }, [notice]);
  function snapshot() {
    const editor = api.current;
    if (!editor || live) return scene;
    return readScene({
      type: "excalidraw",
      elements: editor.getSceneElements(),
      appState: {
        viewBackgroundColor: editor.getAppState().viewBackgroundColor,
      },
    });
  }
  function run(callback: (s: Scene) => void) {
    try {
      callback(snapshot());
    } catch (e) {
      setNotice((e as Error).message);
    }
  }
  function preview() {
    run((next) => {
      if (!next.elements.length) {
        setNotice("Draw something first.");
        return;
      }
      setScene(next);
      setLive(true);
    });
  }
  function save(next: Scene) {
    if (session) {
      session.apply(next);
      return;
    }
    localStorage.setItem(storage, JSON.stringify(next));
    setNotice("Drawing saved in this browser.");
  }
  function download(next: Scene) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [JSON.stringify({ ...next, files: {}, source: "hass-excalidraw" })],
        { type: "application/json" },
      ),
    );
    a.download = "home.excalidraw";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function replace(next: Scene) {
    if (
      (live ? scene.elements.length : api.current?.getSceneElements().length) &&
      !window.confirm("Replace this drawing? Unsaved changes will be lost.")
    )
      return;
    api.current = undefined;
    setRevision((n) => n + 1);
    setSelection(undefined);
    setBound([]);
    setScene(next);
    setEditingStarted(true);
    setLive(false);
  }
  function loadExample() {
    const sample = example();
    if (session) {
      // Don't accidentally toggle real lights that happen to use the sample IDs.
      for (const el of sample.elements) {
        if (el.customData?.hass) el.customData.hass.tap_action = "more-info";
      }
    }
    replace(sample);
  }
  function commit(binding?: Binding) {
    const editor = api.current;
    if (!editor || !selection) return;
    const elements = editor.getSceneElements().map((el) => {
      if (el.id !== selection.id) return el;
      const customData: Record<string, unknown> = { ...el.customData };
      if (binding) customData.hass = binding;
      else delete customData.hass;
      const next = newElementWith(el, { customData });
      setSelection(next);
      return next;
    });
    editor.updateScene({
      elements,
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    });
  }
  const change = useCallback(
    (id: string, value?: string) =>
      setStates((prev) => {
        const entity = prev[id];
        return entity
          ? {
              ...prev,
              [id]: {
                ...entity,
                state: value ?? (entity.state === "on" ? "off" : "on"),
              },
            }
          : prev;
      }),
    [],
  );
  const info = useCallback(
    (id: string) => {
      const entity = states[id];
      if (entity)
        setNotice(
          [
            entity.attributes.friendly_name,
            "·",
            entity.state,
            entity.attributes.unit_of_measurement,
            "·",
            id,
          ]
            .filter(Boolean)
            .join(" "),
        );
    },
    [states],
  );
  const previewProps = { scene, states, demo: !session, change };

  return (
    <main className="studio">
      <header className="top">
        <div className="brand">
          <span>
            <House size={22} />
          </span>
          <div>
            Excalidraw<small>Home Assistant</small>
          </div>
        </div>
        <nav aria-label="Canvas mode">
          <button
            className="action"
            aria-pressed={!live}
            onClick={() => {
              setEditingStarted(true);
              setLive(false);
            }}
          >
            <Pencil />
            Edit
          </button>
          <button
            className="action"
            aria-pressed={live}
            onClick={() => !live && preview()}
          >
            <Eye />
            Live
          </button>
        </nav>
        <div className="actions">
          <button
            className="action icon"
            title="New drawing"
            onClick={() => replace(emptyScene())}
          >
            <FilePlus2 />
          </button>
          <button
            className="action icon"
            title="Open drawing"
            onClick={() => file.current?.click()}
          >
            <FolderOpen />
          </button>
          <input
            type="file"
            hidden
            ref={file}
            accept=".excalidraw,.json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try {
                replace(readScene(JSON.parse(await f.text())));
              } catch (error) {
                setNotice(
                  "Could not open drawing. " + (error as Error).message,
                );
              }
            }}
          />
          <button
            className="action icon"
            title="Download drawing"
            onClick={() => run(download)}
          >
            <Download />
          </button>
          {session && (
            <button
              className="action icon"
              title="Cancel"
              onClick={session.cancel}
            >
              <X />
            </button>
          )}
          <button className="action primary" onClick={() => run(save)}>
            {session ? (
              <>
                <Check />
                Apply
              </>
            ) : (
              <>
                <Save />
                Save
              </>
            )}
          </button>
        </div>
      </header>
      <section className={live ? "workspace preview" : "workspace"}>
        {live && <Live {...previewProps} info={info} />}
        {editingStarted && (
          <div
            className="drawing-surface"
            style={{ visibility: live ? "hidden" : "visible" }}
          >
            <Excalidraw
              key={revision}
              initialData={{ ...scene, scrollToContent: true }}
              excalidrawAPI={(editor) => {
                api.current = editor;
                requestAnimationFrame(() => requestAnimationFrame(fit));
              }}
              onChange={(elements, app) => {
                const selected = elements.filter(
                  (el) => !el.isDeleted && app.selectedElementIds[el.id],
                );
                setSelection(selected.length === 1 ? selected[0] : undefined);
                const items = elements.filter(
                  (el) => !el.isDeleted && el.customData?.hass,
                );
                setBound((prev) =>
                  prev.length === items.length &&
                  items.every((el, i) => el === prev[i])
                    ? prev
                    : items,
                );
              }}
              validateEmbeddable={false}
              aiEnabled={false}
              UIOptions={{
                tools: { image: false },
                canvasActions: {
                  loadScene: false,
                  saveToActiveFile: false,
                  export: false,
                  toggleTheme: false,
                },
              }}
            />
          </div>
        )}
      </section>
      <aside>
        {live ? (
          <Readings {...previewProps} />
        ) : (
          <Inspector
            key={selection?.id}
            selection={selection}
            states={states}
            bound={bound}
            commit={commit}
            select={(el) => {
              api.current?.updateScene({
                appState: { selectedElementIds: { [el.id]: true } },
              });
              api.current?.scrollToContent(el, { animate: true });
            }}
          />
        )}
        {!live && (
          <button className="action fit" onClick={fit}>
            <Maximize />
            Fit drawing
          </button>
        )}
        {!selection && !live && (
          <button className="action" onClick={loadExample}>
            <Map />
            Load sample floor plan
          </button>
        )}
      </aside>
      {notice && (
        <button className="notice" role="status" onClick={() => setNotice("")}>
          {notice}
          <X size={16} />
        </button>
      )}
    </main>
  );
}
