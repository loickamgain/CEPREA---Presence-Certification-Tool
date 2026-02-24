import { Link } from "react-router-dom";
import { PATHS } from "../../router/paths";
import heroCampus from "../../assets/hero-campus.svg";
import unamurLogo from "../../assets/unamur-logo.png";
import roleStudent from "../../assets/role-student.svg";
import roleProfessor from "../../assets/role-professor.svg";
import roleAdmin from "../../assets/role-admin.svg";

const iconClass = "h-5 w-5";

function IconShield() {
  return (
    <svg className={iconClass} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3l7 3v6c0 5-3.5 8-7 9-3.5-1-7-4-7-9V6l7-3z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9.5 12.5l2 2 3.5-3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function IconClock() {
  return (
    <svg className={iconClass} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 8v5l3 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function IconChart() {
  return (
    <svg className={iconClass} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 20h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M7 16v-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12 16v-9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M17 16v-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function IconBell() {
  return (
    <svg className={iconClass} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6 17h12l-1.5-2V11a4.5 4.5 0 00-9 0v4L6 17z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M10 19a2 2 0 004 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function IconLayers() {
  return (
    <svg className={iconClass} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 4l8 4-8 4-8-4 8-4z" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4 12l8 4 8-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M4 16l8 4 8-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function IconUsers() {
  return (
    <svg className={iconClass} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8" r="3" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="17" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4 19a5 5 0 0110 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M14 19a4 4 0 018 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

const FEATURES = [
  {
    title: "Suivi en temps réel",
    description: "Présences validées en direct, consolidées par séance et historisées sans friction.",
    icon: <IconClock />,
  },
  {
    title: "Justifications centralisées",
    description: "Circuit de traitement clair, traçable et complet pour les absences et documents.",
    icon: <IconLayers />,
  },
  {
    title: "Reporting institutionnel",
    description: "Tableaux de bord structurés pour les responsables pédagogiques et administratifs.",
    icon: <IconChart />,
  },
  {
    title: "Notifications intelligentes",
    description: "Alertes ciblées, statut de lecture et relances automatiques sur les événements critiques.",
    icon: <IconBell />,
  },
  {
    title: "Sécurité et conformité",
    description: "Traçabilité des actions et contrôle d'accès par rôle pour un environnement fiable.",
    icon: <IconShield />,
  },
  {
    title: "Multi-rôles harmonisés",
    description: "Une expérience cohérente pour étudiants, enseignants, secrétariat et administration.",
    icon: <IconUsers />,
  },
];

const STEPS = [
  {
    label: "Étape 1",
    title: "Authentification sécurisée",
    description: "Chaque utilisateur accède à un espace dédié, conforme à son rôle et ses autorisations.",
  },
  {
    label: "Étape 2",
    title: "Sessions et présences",
    description: "Les présences sont saisies en temps réel, avec prise en charge des absences justifiées.",
  },
  {
    label: "Étape 3",
    title: "Pilotage et conformité",
    description: "Les données consolidées alimentent des synthèses fiables et exploitables.",
  },
];

const ROLES = [
  {
    title: "Étudiants",
    description: "Suivi clair des présences, alertes sur les absences et accès aux justificatifs.",
    icon: roleStudent,
  },
  {
    title: "Enseignants",
    description: "Gestion rapide des sessions et validation des justificatifs depuis un espace dédié.",
    icon: roleProfessor,
  },
  {
    title: "Administration",
    description: "Supervision globale, reporting institutionnel et conformité aux règles académiques.",
    icon: roleAdmin,
  },
];

export default function HomeCeprea() {
  return (
    <div className="landing-shell fade-in">
      <header className="landing-header">
        <div className="site-container landing-header-inner">
          <div className="landing-brand">
            <img src={unamurLogo} alt="Logo UNamur" />
            <div>
              <div className="landing-brand-title">CEPREA</div>
              <div className="landing-brand-subtitle">Certification de Présence aux Cours</div>
            </div>
          </div>

          <nav className="landing-nav hidden md:flex">
            <a href="#fonctionnalites">Fonctionnalités</a>
            <a href="#process">Processus</a>
            <a href="#roles">Rôles</a>
            <a href="#securite">Fiabilité</a>
          </nav>

          <div className="flex flex-wrap items-center gap-3">
            <Link to={PATHS.public.login} className="btn btn-primary btn-sm">
              Accéder à l'espace CEPREA
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="site-container hero-grid">
            <div>
              <span className="hero-badge">Plateforme institutionnelle</span>
              <h1 className="hero-title">
                Une expérience unifiée pour la <span>certification de présence</span>
              </h1>
              <p className="hero-subtitle">
                CEPREA centralise la gestion des présences, des absences et des justificatifs pour un suivi académique clair,
                sécurisé et conforme aux exigences institutionnelles.
              </p>
              <div className="hero-actions">
                <a href="#fonctionnalites" className="btn btn-secondary">
                  Découvrir la plateforme
                </a>
              </div>
              <div className="hero-stats">
                <div className="hero-stat">
                  <div className="hero-stat-value">+4</div>
                  <div className="hero-stat-label">Rôles métiers couverts</div>
                </div>
                <div className="hero-stat">
                  <div className="hero-stat-value">24/7</div>
                  <div className="hero-stat-label">Accès sécurisé</div>
                </div>
                <div className="hero-stat">
                  <div className="hero-stat-value">100%</div>
                  <div className="hero-stat-label">Traçabilité des actions</div>
                </div>
              </div>
            </div>

            <div className="hero-visual">
              <div className="hero-visual-card">
                <img src={heroCampus} alt="Illustration campus digital" />
              </div>
            </div>
          </div>
        </section>

        <section id="fonctionnalites" className="landing-section">
          <div className="site-container">
            <div className="section-header">
              <span className="section-kicker">Fonctionnalités clés</span>
              <h2 className="section-title">Une plateforme moderne pour une gestion académique exigeante</h2>
              <p className="section-subtitle">
                Chaque module est pensé pour offrir une lecture claire des présences, une gestion rigoureuse des absences et
                une communication fluide entre les acteurs.
              </p>
            </div>
            <div className="feature-grid">
              {FEATURES.map((feature) => (
                <div key={feature.title} className="feature-card">
                  <div className="feature-icon">{feature.icon}</div>
                  <div className="feature-title">{feature.title}</div>
                  <div className="feature-text">{feature.description}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="process" className="landing-section">
          <div className="site-container">
            <div className="section-header">
              <span className="section-kicker">Comment ça marche</span>
              <h2 className="section-title">Un flux clair, du contrôle d'accès au reporting</h2>
              <p className="section-subtitle">
                CEPREA structure la collecte des présences et la validation des justificatifs pour garantir la fiabilité des données.
              </p>
            </div>
            <div className="steps-grid">
              {STEPS.map((step) => (
                <div key={step.title} className="step-card">
                  <span className="step-number">{step.label}</span>
                  <div className="feature-title">{step.title}</div>
                  <div className="feature-text">{step.description}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="roles" className="landing-section">
          <div className="site-container">
            <div className="section-header">
              <span className="section-kicker">Rôles utilisateurs</span>
              <h2 className="section-title">Une interface adaptée à chaque acteur</h2>
              <p className="section-subtitle">
                Chaque rôle bénéficie d'indicateurs dédiés pour agir rapidement et avec précision.
              </p>
            </div>
            <div className="roles-grid">
              {ROLES.map((role) => (
                <div key={role.title} className="role-card">
                  <div className="role-icon">
                    <img src={role.icon} alt="" />
                  </div>
                  <div className="role-title">{role.title}</div>
                  <p className="feature-text">{role.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="securite" className="landing-section">
          <div className="site-container">
            <div className="section-header">
              <span className="section-kicker">Fiabilité & sécurité</span>
              <h2 className="section-title">Des standards institutionnels pour une confiance totale</h2>
              <p className="section-subtitle">
                Gouvernance, conformité et traçabilité sont au coeur de l'architecture CEPREA.
              </p>
            </div>
            <div className="trust-grid">
              <div className="trust-card">
                <div className="feature-title">Contrôle d'accès par rôle</div>
                <div className="feature-text">Des droits précis pour chaque utilisateur, avec un suivi complet des actions.</div>
              </div>
              <div className="trust-card">
                <div className="feature-title">Données auditables</div>
                <div className="feature-text">Historique complet des validations et corrections, exportable pour audits.</div>
              </div>
              <div className="trust-card">
                <div className="feature-title">Disponibilité continue</div>
                <div className="feature-text">Infrastructure pensée pour rester disponible et stable lors des pics d'activité.</div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="site-container footer-grid">
          <div>
            <div className="landing-brand">
              <img src={unamurLogo} alt="Logo UNamur" />
              <div>
                <div className="footer-title">CEPREA</div>
                <div className="footer-text">Certification de Présence aux Cours</div>
              </div>
            </div>
          </div>
          <div>
            <div className="footer-title">Accès rapide</div>
            <div className="footer-text">Connexion, tableau de bord, boîte de réception, profil.</div>
          </div>
          <div>
            <div className="footer-title">Support & conformité</div>
            <div className="footer-text">Politique de confidentialité, sécurité des données, assistance utilisateurs.</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
