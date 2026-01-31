import { Link } from "react-router-dom";
import { GraduationCap, ShieldCheck, QrCode, Users } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-8 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-white">
              <GraduationCap size={20} />
            </div>
            <span className="text-lg font-semibold tracking-tight">CEPREA</span>
          </div>

          <nav className="flex gap-3">
            <Link
              to="/login"
              className="rounded-md px-4 py-2 text-sm font-medium hover:bg-slate-100"
            >
              Connexion
            </Link>
            <Link
              to="/register"
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-60"
            >
              Inscription
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <main className="mx-auto max-w-7xl px-8 py-24">
        <div className="grid grid-cols-1 gap-16 md:grid-cols-2 items-center">
          <div>
            <h1 className="text-4xl font-semibold leading-tight tracking-tight text-slate-900">
              Certification de Présence
              <br />
              <span className="text-primary">Aux Cours</span>
            </h1>

            <p className="mt-6 max-w-xl text-lg text-slate-600">
              CEPREA est une plateforme académique destinée à assurer une
              certification fiable, sécurisée et traçable de la présence des
              étudiants aux cours.
            </p>

            <div className="mt-8 flex gap-4">
              <Link
                to="/login"
                className="rounded-lg bg-primary px-6 py-3 text-white font-medium hover:bg-primary-60"
              >
                Accéder à la plateforme
              </Link>

              <Link
                to="/register"
                className="rounded-lg border border-slate-300 px-6 py-3 font-medium hover:bg-slate-100"
              >
                Créer un compte
              </Link>
            </div>
          </div>

          {/* Card */}
          <div className="rounded-2xl bg-white p-8 shadow-sm border border-slate-100">
            <h3 className="text-lg font-semibold text-slate-900">
              Fonctionnalités principales
            </h3>

            <ul className="mt-6 space-y-5">
              <Feature
                icon={<QrCode size={20} />}
                title="Validation par QR Code"
                description="Génération dynamique de codes de présence par les professeurs."
              />
              <Feature
                icon={<Users size={20} />}
                title="Gestion multi-rôles"
                description="Étudiants, professeurs, secrétariat et administration."
              />
              <Feature
                icon={<ShieldCheck size={20} />}
                title="Sécurité & traçabilité"
                description="Authentification JWT, validation des comptes et historique."
              />
            </ul>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t bg-white">
        <div className="mx-auto max-w-7xl px-8 py-6 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <p className="text-sm text-slate-500">
            © {new Date().getFullYear()} CEPREA — Projet académique UNamur
          </p>

          <div className="flex gap-4 text-sm">
            <Link to="/login" className="text-slate-500 hover:text-primary">
              Connexion
            </Link>
            <Link to="/register" className="text-slate-500 hover:text-primary">
              Inscription
            </Link>
            <a
              href="/api/docs"
              className="text-slate-500 hover:text-primary"
              target="_blank"
              rel="noreferrer"
            >
              API Docs
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Feature({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <li className="flex gap-4">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-50 text-primary">
        {icon}
      </div>
      <div>
        <p className="font-medium text-slate-900">{title}</p>
        <p className="text-sm text-slate-600">{description}</p>
      </div>
    </li>
  );
}
