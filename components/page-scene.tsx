import Navbar from "@/components/navbar";
import Village from "@/components/village";
import type { Shot } from "@/lib/shots";

/** The village header shared by every reading page. */
export default function PageScene({ shot }: { shot: Shot }) {
  return (
    <div className="page-scene">
      <Village shot={shot} />
      <div className="page-nav">
        <Navbar />
      </div>
    </div>
  );
}
