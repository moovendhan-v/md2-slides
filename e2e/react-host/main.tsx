import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { SlideStudio } from "@cybertechmind/md2slides-react";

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

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <Host />
  </QueryClientProvider>,
);
