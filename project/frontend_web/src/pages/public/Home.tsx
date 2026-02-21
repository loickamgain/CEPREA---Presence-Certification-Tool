import React from "react";
import { Link } from "react-router-dom";
import { PATHS } from "../../router/paths";
import homeIllustration from "../../assets/home-illustration.png";

export default function HomeCeprea() {
  return (
    <div className="h-screen flex flex-col bg-[var(--bg)] fade-in overflow-hidden">
      
      {/* --- Bande supérieure avec le titre CEPREA --- */}
      <div className="bg-gradient-to-r from-primary to-primary-60 text-white py-2 text-sm font-semibold text-center uppercase tracking-wide">
        CEPREA
      </div>

      {/* --- Barre de navigation principale --- */}
      <nav className="bg-white/70 backdrop-blur-md shadow-md py-3 border-b border-gray-100">
        <div className="container mx-auto flex justify-between items-center px-6">
          
          {/* Logo + Nom du site */}
          <div className="flex items-center gap-3">
            <img
              src={homeIllustration}
              alt="Logo CEPREA"
              className="w-10 h-10 object-contain"
            />
            <Link
              to="/"
              className="text-lg md:text-xl font-extrabold text-[var(--primary)] tracking-tight"
            >
              Certification de Présence aux Cours
            </Link>
          </div>

        </div>
      </nav>

      {/* --- Section principale avec le contenu d'accueil --- */}
      <main
        className="flex justify-center items-center px-4 bg-gradient-to-br from-primary/10 via-white to-[var(--primary-60)]/5 py-6"
        style={{ height: "calc(100vh - 140px)" }} // Ajuste la hauteur : plein écran - header/footer
      >
        <div className="bg-white shadow-xl rounded-2xl p-8 flex flex-col md:flex-row items-center justify-between gap-8 w-full max-w-6xl transform hover:scale-[1.005] transition duration-300 ease-in-out">
          
          {/* Illustration à gauche */}
          <img
            src={homeIllustration}
            alt="Illustration d'accueil"
            className="w-full md:w-1/3 max-h-[320px] object-contain drop-shadow-md"
          />

          {/* --- Contenu texte à droite --- */}
          <div className="flex-1 flex flex-col justify-center fade-up text-left">
            
            {/* Titre principal */}
            <h1 className="text-3xl md:text-4xl font-extrabold text-slate-800 mb-5 leading-snug">
              Bienvenue sur le Dashboard du site{" "}
              <span className="text-[var(--primary)]">CEPREA</span>
            </h1>

            {/* Description / Texte informatif */}
            <div className="text-base text-slate-600 mb-8 leading-relaxed space-y-4">
              <p>Une plateforme unique pour une gestion académique simplifiée.</p>
              <p>
                <strong>CEPREA</strong> permet la certification sécurisée des présences aux cours, en présentiel comme à distance.
              </p>
              <p>
                Chaque utilisateur dispose d’un espace dédié pour consulter, gérer et analyser les données liées aux séances et aux présences.
              </p>
              <p>
                Pensée pour un environnement académique structuré, la plateforme garantit fiabilité, clarté et efficacité dans le suivi des activités pédagogiques.
              </p>
            </div>

            {/* --- Bouton centré uniquement --- */}
            <div className="flex justify-center">
              <Link
                to={PATHS.public.login}
                className="inline-flex items-center justify-center bg-gradient-to-r from-[var(--primary)] to-[var(--primary-60)] hover:opacity-90 text-white text-sm font-semibold py-2 px-6 rounded-full shadow-md transform hover:scale-105 transition duration-300 ease-in-out"
              >
                Accéder à l’espace CEPREA
              </Link>
            </div>
          </div>
        </div>
      </main>

      {/* --- Pied de page --- */}
      <footer className="bg-gradient-to-r from-[var(--primary-60)] to-[var(--primary)] text-white py-2 text-center text-xs shadow-inner">
        <p className="font-medium opacity-90">
          &copy; 2026 CEPREA — Tous droits réservés.
        </p>
      </footer>
    </div>
  );
}
