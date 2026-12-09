import { createFileRoute } from "@tanstack/react-router";
import { Cuantica } from "@/components/cuantica";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <Cuantica />;
}
