import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  GraduationCap,
  QrCode,
  ShieldCheck,
  Users,
} from "lucide-react";
import { PATHS } from "../../router/paths";
import homeCalendar from "../../assets/home-calendar.png";
import homeIllustration from "../../assets/home-illustration.png";

export default function Home() {
  const accessPath = PATHS.public.login;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Décor de fond très léger, pour un rendu premium sans surcharger */}
      <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-24 -right-24 h-80 w-80 rounded-full bg-emerald-200/35 blur-3xl" />
        <div className="absolute top-40 -left-24 h-96 w-96 rounded-full bg-sky-200/25 blur-3xl" />
        <div className="absolute bottom-0 right-10 h-80 w-80 rounded-full bg-emerald-200/20 blur-3xl" />
      </div>

      <main className="relative z-10">
        <div className="mx-auto max-w-6xl px-6 py-14 md:py-20">
          {/* En-tête minimal (logo + nom) */}
          <header className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[color:var(--primary)] text-white shadow-sm">
                <GraduationCap size={18} />
              </div>

              <div className="leading-tight">
                <div className="text-xs uppercase tracking-wide text-slate-500">CEPREA</div>
                <div className="text-sm font-semibold text-slate-900">
                  Certification de présence aux cours
                </div>
              </div>
            </div>

            <span className="hidden rounded-full border border-slate-200 bg-white/80 px-3 py-1 text-xs font-semibold text-slate-600 shadow-sm backdrop-blur md:inline-flex">
              Plateforme académique
            </span>
          </header>

          {/* Hero (texte à gauche, visuel à droite) */}
          <section className="mt-12 grid items-center gap-12 md:grid-cols-[1.1fr_0.9fr] md:gap-16">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-3 py-1 text-xs font-semibold text-slate-600 shadow-sm backdrop-blur">
                <span className="h-2 w-2 rounded-full bg-[color:var(--primary)]" />
                Présence certifiée en 1 scan
              </span>

              <h1 className="mt-5 text-4xl font-semibold leading-tight text-slate-900 md:text-5xl">
                La présence, <span className="text-[color:var(--primary)]">certifiée</span> et
                <span className="text-[color:var(--primary)]"> traçable</span>, en quelques
                secondes.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 md:text-lg">
                Un flux simple et visuel : génération QR, scan instantané, suivi centralisé et
                rapports exportables pour chaque rôle.
              </p>

              <div className="mt-8 grid max-w-xl grid-cols-1 gap-3 sm:grid-cols-3">
                <Stat label="Validation" value="QR dynamique" />
                <Stat label="Accès" value="Multi-rôles" />
                <Stat label="Suivi" value="Historique" />
              </div>
            </div>

            <div className="relative">
              <div className="rounded-3xl border border-slate-200 bg-white/85 p-6 shadow-sm backdrop-blur md:p-8">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">Aperçu visuel</div>
                    <div className="mt-1 text-sm text-slate-600">
                      Un dashboard clair, des actions directes, aucun superflu.
                    </div>
                  </div>

                  <div className="rounded-2xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
                    v1
                  </div>
                </div>

                <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <img
                    src={homeIllustration}
                    alt="Illustration de la gestion des présences"
                    className="w-full rounded-xl object-contain"
                  />
                </div>

                <div className="mt-6 grid grid-cols-2 gap-3">
                  <MiniCard label="Temps moyen" value="< 10 sec" />
                  <MiniCard label="Traçabilité" value="100%" />
                </div>

                {/* Version empilée pour mobile (overlay désactivé) */}
                <div className="mt-4 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm md:hidden">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-50">
                    <img
                      src={homeCalendar}
                      alt="Calendrier de validation"
                      className="h-8 w-8 object-contain"
                    />
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-wide text-slate-500">
                      Pointage instantané
                    </div>
                    <div className="text-sm font-semibold text-slate-900">
                      Calendrier validé
                    </div>
                  </div>
                </div>
              </div>

              {/* Overlay premium (desktop) */}
              <div className="pointer-events-none absolute -bottom-8 right-6 hidden md:flex">
                <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-md">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-50">
                    <img
                      src={homeCalendar}
                      alt="Calendrier de validation"
                      className="h-8 w-8 object-contain"
                    />
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-wide text-slate-500">
                      Pointage instantané
                    </div>
                    <div className="text-sm font-semibold text-slate-900">Calendrier validé</div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Features en grille */}
          <section className="mt-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-slate-900">Fonctionnalités clés</div>
                <p className="mt-1 max-w-xl text-sm text-slate-600">
                  Une expérience fluide, des actions rapides, une visibilité complète.
                </p>
              </div>
              <span className="hidden rounded-full border border-slate-200 bg-white/80 px-3 py-1 text-xs font-semibold text-slate-600 shadow-sm backdrop-blur md:inline-flex">
                Conçu pour être lisible
              </span>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Feature
                icon={<QrCode size={18} />}
                title="QR code dynamique"
                description="Génération côté professeur, scan côté étudiant."
              />
              <Feature
                icon={<Users size={18} />}
                title="Gestion multi-rôles"
                description="Étudiant, professeur, secrétariat, administration."
              />
              <Feature
                icon={<ShieldCheck size={18} />}
                title="Sécurité et contrôle"
                description="Authentification, permissions par rôle, traçabilité."
              />
              <Feature
                icon={<BarChart3 size={18} />}
                title="Suivi et exports"
                description="Statistiques et exports adaptés aux modules."
              />
            </div>
          </section>

          {/* CTA final après les features */}
          <div className="mt-12 flex justify-center">
            <Link
              to={accessPath}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[color:var(--primary)] px-7 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[color:var(--primary-60)]"
            >
              Accéder à la plateforme
              <ArrowRight size={18} />
            </Link>
          </div>

          {/* Footer minimal */}
          <footer className="mt-14 border-t border-slate-200 pt-8 text-sm text-slate-500">
            © {new Date().getFullYear()} CEPREA — Projet académique
          </footer>
        </div>
      </main>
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
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[color:var(--primary)]">
        {icon}
      </div>
      <div className="mt-4 text-sm font-semibold text-slate-900">{title}</div>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white/80 p-4 shadow-sm backdrop-blur">
      <div className="text-xs font-semibold text-slate-500">{label}</div>
      <div className="mt-1 text-sm font-semibold text-slate-900">{value}</div>
    </div>
  );
}

function MiniCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 text-sm shadow-sm">
      <div className="text-xs font-semibold text-slate-500">{label}</div>
      <div className="mt-1 text-sm font-semibold text-slate-900">{value}</div>
    </div>
  );
}
