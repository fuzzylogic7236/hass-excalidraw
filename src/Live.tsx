import { useEffect, useRef } from "react";
import { DoorOpen, Lightbulb, Thermometer, Wind, Radio } from "lucide-react";
import "./card";
import type { ExcalidrawCard } from "./card";
import { CARD, readBinding, status, type Scene, type States } from "./model";
import { examples } from "./example";

type Props = {
  scene: Scene;
  states: States;
  demo: boolean;
  change: (id: string, value?: string) => void;
  info: (id: string) => void;
};

export function Live({ scene, states, demo, change, info }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const card = useRef<ExcalidrawCard>();
  const infoRef = useRef(info);
  infoRef.current = info;
  useEffect(() => {
    const el = document.createElement(CARD) as ExcalidrawCard;
    el.preview = !demo;
    el.setConfig({ type: "custom:" + CARD, scene });
    el.addEventListener("hass-more-info", (event) =>
      infoRef.current((event as CustomEvent).detail.entityId),
    );
    host.current!.replaceChildren(el);
    card.current = el;
    return () => el.remove();
  }, [scene, demo]);
  useEffect(() => {
    card.current!.hass = {
      states,
      callService: async (_domain, _service, data) => {
        if (demo) change(data.entity_id);
      },
    };
  }, [states, demo, change, scene]);
  return <div className="paper" ref={host} />;
}

export function Readings({ scene, states, demo, change }: Omit<Props, "info">) {
  if (!demo)
    return (
      <>
        <h2>
          <Radio /> Live states
        </h2>
        <p>Read-only preview. Actions are available on the saved dashboard.</p>
        {scene.elements.map((el) => {
          const link = readBinding(el);
          if (!link) return null;
          const data = status(link, states[link.entity]);
          return (
            <div className="row" key={el.id}>
              <span className="grow">{data.name}</span>
              <strong>{data.value}</strong>
            </div>
          );
        })}
      </>
    );
  return (
    <>
      <h2>
        <Radio /> Simulator
      </h2>
      <p>
        Try the lights on the drawing or change a value here. All devices are
        simulated.
      </p>
      <h3>Lights</h3>
      {examples.slice(0, 5).map(({ entity_id: id, attributes }, i) => {
        const on = states[id]?.state === "on";
        const Icon = i === 4 ? DoorOpen : Lightbulb;
        return (
          <div key={id}>
            {i === 4 && <h3>Sensors</h3>}
            <button
              className="row"
              role="switch"
              aria-checked={on}
              aria-label={attributes.friendly_name}
              onClick={() => change(id)}
            >
              <Icon size={19} className={on ? "lit" : ""} />
              <span className="grow">{attributes.friendly_name}</span>
              {i === 4 && (
                <span className="value">{on ? "Open" : "Closed"}</span>
              )}
              <span className="toggle" />
            </button>
          </div>
        );
      })}
      {examples.slice(5).map(({ entity_id: id, attributes }, i) => {
        const Icon = i ? Wind : Thermometer;
        return (
          <label key={id}>
            <span className="row">
              <Icon size={19} />
              <span className="grow">{attributes.friendly_name}</span>
              <strong>
                {states[id]?.state} {attributes.unit_of_measurement}
              </strong>
            </span>
            <input
              aria-label={attributes.friendly_name}
              type="range"
              min={i ? 400 : 12}
              max={i ? 2000 : 32}
              value={states[id]?.state}
              onChange={(e) => change(id, e.target.value)}
            />
          </label>
        );
      })}
    </>
  );
}
