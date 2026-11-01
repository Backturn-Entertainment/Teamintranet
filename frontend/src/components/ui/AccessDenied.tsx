import { ShieldX } from "lucide-react";
import { Link } from "react-router-dom";

export function AccessDenied() {
  return (
    <section className="panel access-denied">
      <span className="access-icon"><ShieldX size={30} /></span>
      <h1>Kein Zugriff</h1>
      <p>Für diesen Bereich fehlt deinem Account die benötigte Berechtigung.</p>
      <Link to="/" className="btn btn-secondary">Zurück zum Dashboard</Link>
    </section>
  );
}
