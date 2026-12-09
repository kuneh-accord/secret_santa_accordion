import { useEffect, useState } from "react";
import { Shell } from "./components/Shell.tsx";
import { Landing } from "./pages/Landing.tsx";
import { CreateKey } from "./pages/CreateKey.tsx";
import { Reveal } from "./pages/Reveal.tsx";
import { Organizer } from "./organizer/Organizer.tsx";

function useHashRoute() {
  const read = () => {
    const raw = window.location.hash.replace(/^#/, "");
    const [path, query] = raw.split("?");
    return { path: path || "/", params: new URLSearchParams(query ?? "") };
  };
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}

export function App() {
  const { path } = useHashRoute();

  if (path === "/organizer") {
    return (
      <Shell route={path} mode="organizer">
        <Organizer />
      </Shell>
    );
  }
  return (
    <Shell route={path}>
      {path === "/reveal" ? <Reveal /> : path === "/key" ? <CreateKey /> : <Landing />}
    </Shell>
  );
}
