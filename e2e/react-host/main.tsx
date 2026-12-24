import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { SlideStudio } from "@cybertechmind/md2slides-react";
import { ArchDiagram, ArchEditor } from "@cybertechmind/md2slides-react/diagram";

const q = new URLSearchParams(location.search);
const DECK = "---\ntitle: Host page\n---\n^ Embedded\n# Slides in your app\nThe studio inside another site.\n\n:::cards\n- rocket | Fast | Loads with the page\n- palette | Yours | Follows your theme\n:::\n\n---\n# Second slide\n- One\n- Two\n";

function Host() {
  const [md, setMd] = useState(DECK);
  return (
    <div style={{ height: "100vh" }}>
      <SlideStudio value={md} onChange={setMd} theme={q.get("theme") === "light" ? "light" : "dark"} defaultEditMode={q.get("mode") === "slides" ? "slides" : "markdown"} />
    </div>
  );
}

const DIAGRAM = "Users => Next.js: HTTPS\nCloud {\n  Next.js => API [nodejs]\n  API => Postgres\n}\nAPI --> Alerts";

/** The diagram on its own, and the editor, without the slide studio. */
function Diagrams() {
  const [code, setCode] = useState(DIAGRAM);
  const theme = q.get("theme") === "light" ? "light" : "dark";
  return q.get("page") === "diagram" ? (
    <div style={{ background: theme === "light" ? "#fff" : "#09090b", width: 640, padding: 20 }}>
      <ArchDiagram code={code} theme={theme} />
    </div>
  ) : (
    <div style={{ height: "100vh" }}>
      <ArchEditor value={code} onChange={setCode} theme={theme} readOnly={q.has("readonly")} />
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    {q.has("page") ? <Diagrams /> : <Host />}
  </QueryClientProvider>,
);
