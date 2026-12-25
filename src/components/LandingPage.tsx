import { useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, FileText, MessageSquare, Radio } from 'lucide-react';

interface LandingPageProps {
  onLookupCode: (code: string) => void;
  onOpenAdvisor: () => void;
}

const HERO_IMAGE = '/src/assets/images/hero_cabinet_workspace_1798208559138.jpg';
const FLATLAY_IMAGE = '/src/assets/images/dossier_folder_flatlay_1798208558087.jpg';
const PORTRAIT_IMAGE = '/src/assets/images/advisor_portrait_1798208559657.jpg';

export function LandingPage({ onLookupCode, onOpenAdvisor }: LandingPageProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [flatlayImgFailed, setFlatlayImgFailed] = useState(false);
  const [portraitImgFailed, setPortraitImgFailed] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase().replace(/\s+/g, '');
    if (!/^CLD-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(cleaned)) {
      setError('Saisissez un code valide au format CLD-XXXX-XXXX.');
      return;
    }
    setError('');
    onLookupCode(cleaned);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Top Bar Contract: strictly 3 zones */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#accueil"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            ClairDossier
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#suivi" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Suivi client
            </a>
            <a href="#methode" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Fonctionnement
            </a>
            <a href="#fonctionnalites" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Avantages
            </a>
            <a href="#securite" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Confidentialité
            </a>
          </nav>

          <button
            type="button"
            onClick={onOpenAdvisor}
            className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Espace conseiller
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split */}
        <section id="accueil" className="bg-white border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-6 py-14 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs font-medium text-slate-500 tracking-wide">
                  Programme de dotation · 980 000 € · Sélection au mérite
                </p>
                <h1
                  className="mt-4 font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-slate-900 leading-[1.12]"
                  style={{ textWrap: 'balance' }}
                >
                  Dotation de 980 000 € attribuée au projet le plus méritant
                </h1>
                <p className="mt-5 text-base text-slate-600 leading-relaxed max-w-xl">
                  Suivez en temps réel l’examen de votre candidature, les pièces attendues et les retours du comité d’évaluation. Aucun compte n’est nécessaire pour consulter votre dossier.
                </p>

                {/* Primary Focal Anchor: Client tracking code lookup */}
                <form
                  id="suivi"
                  onSubmit={handleSubmit}
                  className="mt-8 bg-[#F8FAFC] border border-slate-200 rounded-xl p-5"
                >
                  <label
                    htmlFor="tracking-code-input"
                    className="block text-sm font-semibold text-slate-900"
                  >
                    Consulter mon dossier
                  </label>
                  <p className="mt-1 text-xs text-slate-500">
                    Entrez le code communiqué par votre conseiller pour ouvrir votre suivi en direct.
                  </p>
                  <div className="mt-3.5 flex flex-col sm:flex-row gap-2.5">
                    <input
                      id="tracking-code-input"
                      type="text"
                      value={code}
                      onChange={(e) => {
                        setCode(e.target.value.toUpperCase());
                        if (error) setError('');
                      }}
                      placeholder="CLD-7K4M-9X2P"
                      autoComplete="off"
                      spellCheck={false}
                      className="flex-1 min-w-0 font-mono text-sm px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] tabular-nums"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Accéder
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  {error && (
                    <p className="mt-2.5 text-xs font-medium text-red-700" role="alert">
                      {error}
                    </p>
                  )}
                </form>
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                  {heroImgFailed ? (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 p-8 text-center">
                      <FileText className="w-10 h-10 text-[#1E3A5F] mb-3" aria-hidden="true" />
                      <p className="text-sm font-medium text-slate-700">Espace de suivi ClairDossier</p>
                    </div>
                  ) : (
                    <img
                      src={HERO_IMAGE}
                      alt="Conseillère travaillant sur des dossiers clients organisés dans un cabinet lumineux"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Quiet full-width value row below split */}
            <div className="mt-14 pt-8 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
              <div>
                <p className="font-semibold text-slate-900 tabular-nums">Enveloppe de 980 000 €</p>
                <p className="mt-1 text-slate-600">Attribuée intégralement selon des critères d’impact, de faisabilité et de transparence.</p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">Évaluation suivie en direct</p>
                <p className="mt-1 text-slate-600">Chaque étape de lecture et chaque demande de pièce s’actualisent immédiatement sur votre page.</p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">Aucun frais de dossier</p>
                <p className="mt-1 text-slate-600">Le dépôt et le suivi de votre candidature sont entièrement gratuits et confidentiels.</p>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="methode" className="max-w-6xl mx-auto px-6 py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-5">
              <div className="h-72 sm:h-80 lg:h-full min-h-[300px] rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                {flatlayImgFailed ? (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 p-8">
                    <FileText className="w-10 h-10 text-[#1E3A5F]" aria-hidden="true" />
                  </div>
                ) : (
                  <img
                    src={FLATLAY_IMAGE}
                    alt="Dossiers clients reliés en lin bleu ardoise et fiches de contrôle"
                    referrerPolicy="no-referrer"
                    onError={() => setFlatlayImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-center">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900" style={{ textWrap: 'balance' }}>
                Un processus de sélection clair en trois étapes
              </h2>
              <p className="mt-3 text-slate-600 leading-relaxed max-w-xl">
                Chaque candidature est examinée avec la même rigueur afin d’identifier l’initiative la plus méritante, durable et transparente.
              </p>

              <div className="mt-8 divide-y divide-slate-200 border-y border-slate-200">
                <div className="py-5 flex gap-5">
                  <span className="font-mono text-xs font-medium text-slate-400 pt-1 tabular-nums">01</span>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">Enregistrement de la candidature</h3>
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                      Dès réception, un code confidentiel unique vous est transmis pour accéder à votre espace de suivi personnel.
                    </p>
                  </div>
                </div>
                <div className="py-5 flex gap-5">
                  <span className="font-mono text-xs font-medium text-slate-400 pt-1 tabular-nums">02</span>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">Vérification & examen du mérite</h3>
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                      Le comité analyse vos pièces justificatives, la clarté de votre budget et l’impact concret de votre projet.
                    </p>
                  </div>
                </div>
                <div className="py-5 flex gap-5">
                  <span className="font-mono text-xs font-medium text-slate-400 pt-1 tabular-nums">03</span>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">Décision finale en temps réel</h3>
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                      Suivez chaque avancée et échangez directement avec le comité jusqu’à l’annonce du projet retenu.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="fonctionnalites" className="bg-white border-y border-slate-200">
          <div className="max-w-6xl mx-auto px-6 py-20">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 max-w-xl" style={{ textWrap: 'balance' }}>
              Moins d’e-mails de relance, plus de clarté pour vos clients
            </h2>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="border-t border-slate-200 pt-5">
                <Radio className="w-5 h-5 text-[#1E3A5F]" aria-hidden="true" />
                <h3 className="mt-4 text-base font-semibold text-slate-900">Synchronisation en direct</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Les écrans clients restent synchronisés automatiquement par flux temps réel à chaque modification enregistrée dans PostgreSQL.
                </p>
              </div>
              <div className="border-t border-slate-200 pt-5">
                <CheckCircle2 className="w-5 h-5 text-[#1E3A5F]" aria-hidden="true" />
                <h3 className="mt-4 text-base font-semibold text-slate-900">Suivi des pièces justificatives</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Demandez vos justificatifs, laissez le client signaler un envoi avec lien sécurisé et validez ou demandez une correction en un clic.
                </p>
              </div>
              <div className="border-t border-slate-200 pt-5">
                <MessageSquare className="w-5 h-5 text-[#1E3A5F]" aria-hidden="true" />
                <h3 className="mt-4 text-base font-semibold text-slate-900">Échanges rattachés au dossier</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Conservez un historique horodaté des messages échangés entre le client et son conseiller, directement sous la chronologie du projet.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Privacy / Trust */}
        <section id="securite" className="max-w-6xl mx-auto px-6 py-20">
          <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-8">
              <p className="text-xs font-medium text-slate-500">Confidentialité & maîtrise des données</p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900">
                Vos dossiers clients restent hébergés dans votre base Neon
              </h2>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed max-w-2xl">
                Chaque dossier public est accessible uniquement par son code aléatoire non devinable. Les coordonnées complètes et notes internes ne sont jamais exposées sur la vue client.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onOpenAdvisor}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Ouvrir mon espace conseiller
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="md:col-span-4 flex items-center gap-4 md:justify-end">
              <div className="w-16 h-16 rounded-full overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                {portraitImgFailed ? (
                  <div className="w-full h-full flex items-center justify-center text-sm font-semibold text-[#1E3A5F]">
                    CL
                  </div>
                ) : (
                  <img
                    src={PORTRAIT_IMAGE}
                    alt="Portrait de conseillère"
                    referrerPolicy="no-referrer"
                    onError={() => setPortraitImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="text-sm">
                <p className="font-semibold text-slate-900">Claire Lefèvre</p>
                <p className="text-slate-500 text-xs">Cabinet associé · Paris</p>
                <p className="text-slate-600 text-xs mt-1 max-w-[200px]">
                  « Nos appels de suivi ont diminué dès la mise en place des liens en direct. »
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>ClairDossier · Suivi de dossiers clients en temps réel</p>
          <div className="flex items-center gap-5">
            <a href="#suivi" className="hover:text-slate-900 transition-colors">Suivi client</a>
            <button
              type="button"
              onClick={onOpenAdvisor}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Espace conseiller
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
