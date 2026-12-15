import { useEffect, useState, useSyncExternalStore } from "react";
import { useHacklet } from "hacklet/sdk/react";
import type { Lease } from "../account/boundary";
import { jobs, type Job } from "./jobs";
import { Ask } from "./Ask";
export function Queue({ lease }: { lease: Lease }) {
  const store = jobs(useHacklet(), lease),
    items = useSyncExternalStore(store.subscribe, store.get);
  const [rows, set] = useState<Job[]>([]),
    [error, fail] = useState(""),
    [resume, open] = useState<Awaited<ReturnType<typeof store.restore>>>();
  const key = items.map((x) => x.id + x.status).join();
  function refresh() {
    fail("");
    void store.pending().then(set, () => fail("Couldn’t load queue."));
  }
  useEffect(refresh, [key]);
  const progress = new Map(items.map((item) => [item.id, item]));
  return (
    <>
      {items
        .filter((x) => x.stop)
        .map((x) => (
          <div className="row" key={x.id}>
            <span>
              {x.status}
              <small>{x.text.slice(-100)}</small>
            </span>
            <button onClick={x.stop}>Stop</button>
          </div>
        ))}
      {error && (
        <button className="row" onClick={refresh}>
          {error} Refresh
        </button>
      )}
      {rows.map((j) => (
        <div className="ai" key={j.id}>
          <strong>
            {j.state === "failed"
              ? progress.get(j.id)?.status ?? "Answer failed"
              : j.state === "queued" ? "Queued" : "Interrupted"}
            {j.attempts >= 2 && " · Retry used"}
          </strong>
          <p>{j.question}</p>
          <div className="ai-answer">{j.partial}</div>
          {j.attempts < 2 && (
            <button className="row" onClick={() => void store.restore(j).then(open, (e) => fail(e.message))}>
              {j.attempts ? "Review retry · may charge again" : "Review and send"}
            </button>
          )}
          <button
            className="row"
            onClick={() => void store.cancel(j).then(refresh, () => fail("Couldn’t cancel."))}
          >
            Cancel request
          </button>
        </div>
      ))}
      {resume && <Ask {...resume} lease={lease} close={() => open(undefined)} />}
    </>
  );
}
