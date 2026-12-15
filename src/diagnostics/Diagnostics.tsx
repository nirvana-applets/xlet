import { useState } from "react";
import type { Hacklet } from "hacklet/sdk";

export function Diagnostics({ client }: { client: Hacklet }) {
  const [report, show] = useState("");
  return <main style={{ padding: "56px 20px", font: "16px system-ui" }}>
    <h1>X diagnostics</h1>
    <button style={{ minHeight: 48 }} onClick={() => {
      const enabled = Object.entries(client.limits)
        .filter(([, value]) => value === true)
        .map(([name]) => name);
      show(enabled.join(", ") || "No optional flags enabled");
    }}>Check host capabilities</button>
    <p role="status">{report}</p>
  </main>;
}
