import { useState } from "react";
import {
  CircleDashed,
  Link2,
  MousePointer2,
  Search,
  Unlink2,
} from "lucide-react";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import {
  canToggle,
  defaults,
  isShape,
  readBinding,
  status,
  type Binding,
  type States,
} from "./model";

type Props = {
  selection?: ExcalidrawElement;
  states: States;
  bound: ExcalidrawElement[];
  select: (el: ExcalidrawElement) => void;
  commit: (next?: Binding) => void;
};

export function Inspector({ selection, states, bound, select, commit }: Props) {
  const [query, setQuery] = useState("");
  const [picking, setPicking] = useState(false);
  const binding = selection && readBinding(selection);
  const entity = binding && states[binding.entity];
  if (!selection)
    return (
      <>
        <h2>
          <Link2 /> Entity bindings
        </h2>
        <div className="hint">
          <MousePointer2 size={18} />
          Select one shape or text element to connect it to Home Assistant.
        </div>
        <h3>Connected elements · {bound.length}</h3>
        {bound.map((el) => {
          const b = readBinding(el)!;
          const s = status(b, states[b.entity]);
          return (
            <button key={el.id} className="row" onClick={() => select(el)}>
              <span className="grow">
                {s.name}
                <small>{el.type}</small>
              </span>
              <span className={s.missing ? "warning" : "value"}>{s.value}</span>
            </button>
          );
        })}
        {!bound.length && <p>No connections yet.</p>}
      </>
    );
  const matches =
    !binding || picking
      ? Object.keys(states)
          .filter((id) =>
            (id + " " + (states[id]?.attributes.friendly_name ?? ""))
              .toLowerCase()
              .includes(query.trim().toLowerCase()),
          )
          .slice(0, 60)
      : [];
  return (
    <>
      <h2>
        <CircleDashed />{" "}
        {selection.type[0].toUpperCase() + selection.type.slice(1)}
      </h2>
      <h3>Home Assistant entity</h3>
      {binding && !picking ? (
        <>
          <button className="row choice" onClick={() => setPicking(true)}>
            <span className="grow">
              {entity?.attributes.friendly_name ?? "Change entity"}
              <small>{binding.entity}</small>
            </span>
            <Search size={16} />
          </button>
          <div className="row">
            <span>Current value</span>
            <strong>{status(binding, entity).value}</strong>
          </div>
          <hr />
          <label>
            Tap action
            <select
              value={binding.tap_action}
              onChange={(e) =>
                commit({
                  ...binding,
                  tap_action: e.target.value as Binding["tap_action"],
                })
              }
            >
              <option value="more-info">Show more info</option>
              {canToggle(binding.entity) && (
                <option value="toggle">Toggle</option>
              )}
              <option value="none">No action</option>
            </select>
          </label>
          {selection.type === "text" ? (
            <p>Live mode replaces this text with the entity value and unit.</p>
          ) : (
            <>
              <h3>{isShape(selection.type) ? "Fill color" : "Line color"}</h3>
              {(["active", "inactive"] as const).map((key) => (
                <label className="row" key={key}>
                  {key === "active" ? "Active" : "Inactive"}
                  <input
                    type="color"
                    aria-label={key + " color"}
                    value={binding[key]}
                    onChange={(e) =>
                      commit({ ...binding, [key]: e.target.value })
                    }
                  />
                </label>
              ))}
              <label>
                Active at or above
                <input
                  type="number"
                  step="any"
                  placeholder="Use entity state"
                  defaultValue={binding.threshold}
                  onChange={(e) =>
                    commit({
                      ...binding,
                      threshold:
                        e.target.value === ""
                          ? undefined
                          : Number(e.target.value),
                    })
                  }
                />
              </label>
              <p>
                Leave blank for states like on, open, playing or home. Enter a
                threshold for numeric sensors.
              </p>
            </>
          )}
          <button className="action danger" onClick={() => commit()}>
            <Unlink2 />
            Remove binding
          </button>
        </>
      ) : (
        <>
          <label className="search">
            <Search size={16} />
            <input
              type="search"
              aria-label="Search entities"
              placeholder="Name or entity ID"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {binding && (
            <button className="action" onClick={() => setPicking(false)}>
              Cancel
            </button>
          )}
          {matches.map((id) => (
            <button
              key={id}
              className="row"
              onClick={() => {
                commit(defaults(id));
                setPicking(false);
                setQuery("");
              }}
            >
              <span className="grow">
                {states[id]?.attributes.friendly_name || id}
                <small>{id}</small>
              </span>
              <span className="value">{states[id]?.state}</span>
            </button>
          ))}
          {!matches.length && <p>No matching entities.</p>}
        </>
      )}
    </>
  );
}
