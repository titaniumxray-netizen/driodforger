import { useState } from 'react';
import { ArrowRight, Code2, ShieldCheck, Smartphone, Terminal } from 'lucide-react';

interface AuthGateProps {
  onSignIn: () => Promise<void>;
  error: string | null;
}

export function AuthGate({ onSignIn, error }: AuthGateProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleClick = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F14] text-[#E6EDF3] flex flex-col">
      {/* Strict 3-zone top bar */}
      <header className="w-full max-w-[1280px] mx-auto px-6 md:px-10 h-16 flex items-center justify-between gap-8 border-b border-[#212A36]">
        <span className="font-display text-lg font-bold tracking-tight text-[#E6EDF3] whitespace-nowrap shrink-0">
          DROIDFORGE
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#9BA7B4]">
          <a href="#workflow" className="hover:text-[#E6EDF3] transition-colors whitespace-nowrap shrink-0">
            Workflow
          </a>
          <a href="#frameworks" className="hover:text-[#E6EDF3] transition-colors whitespace-nowrap shrink-0">
            Frameworks
          </a>
          <a href="#security" className="hover:text-[#E6EDF3] transition-colors whitespace-nowrap shrink-0">
            Security
          </a>
        </nav>
        <button
          type="button"
          onClick={handleClick}
          disabled={signingIn}
          className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {signingIn ? 'Signing in...' : 'Sign in with Google'}
        </button>
      </header>

      <main className="flex-1 w-full max-w-[1280px] mx-auto px-6 md:px-10 py-12 lg:py-16 flex flex-col gap-16">
        {/* Balanced 2-column hero split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium tracking-wide text-emerald-400 mb-4">
              Cloud Android Development Platform
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#E6EDF3] leading-[1.08] mb-5">
              Build Android Apps. No SDK Required.
            </h1>
            <p className="text-base text-[#9BA7B4] leading-relaxed max-w-xl mb-8">
              Upload your Android Studio archive, import a GitHub repository, or start from a Kotlin, Java, Flutter, or Capacitor template. Edit code in your browser, validate manifests and Gradle configs, and manage APK and AAB build pipelines with zero local installs.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleClick}
                disabled={signingIn}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-lg transition-colors whitespace-nowrap"
              >
                {signingIn ? 'Opening Google Sign-In...' : 'Open Workspace'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#workflow"
                className="inline-flex items-center px-4 py-3 text-sm font-medium text-[#C9D1D9] hover:text-white transition-colors whitespace-nowrap"
              >
                Explore capabilities
              </a>
            </div>
            {error && (
              <p className="mt-4 text-sm text-red-400" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="lg:col-span-6 relative rounded-xl overflow-hidden border border-[#212A36] bg-[#11161D] min-h-[300px] lg:min-h-[380px]">
            {!imgFailed ? (
              <img
                src="/src/assets/images/hero_droidforge_studio_1798381477525.jpg"
                alt="Minimalist matte black smartphone resting on an anodized aluminum developer workstation"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover lg:h-full"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#11161D] to-[#0B0F14] p-8 text-center">
                <Smartphone className="w-12 h-12 text-emerald-500/70 mb-4" />
                <p className="text-sm font-medium text-[#C9D1D9]">DROIDFORGE Cloud Build Environment</p>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0B0F14]/90 via-[#0B0F14]/40 to-transparent" />
            <div className="absolute bottom-5 left-6 right-6 flex items-center justify-between gap-4 text-xs text-[#C9D1D9]">
              <span>Kotlin · Java · Flutter · React Native · Capacitor</span>
              <span className="font-mono tabular-nums text-[#9BA7B4]">API 24–35</span>
            </div>
          </div>
        </section>

        {/* Full-width 4-column capability strip below the split */}
        <section
          id="workflow"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-y border-[#212A36] divide-y sm:divide-y-0 sm:divide-x divide-[#212A36]"
        >
          <div className="py-6 sm:pr-6">
            <Code2 className="w-5 h-5 text-emerald-400 mb-3" />
            <h2 className="text-sm font-semibold text-[#E6EDF3] mb-1.5">Browser Code Editor</h2>
            <p className="text-xs text-[#9BA7B4] leading-relaxed">
              Multi-tab Monaco editor with syntax highlighting, cross-file search, formatting, and persistent cloud saves.
            </p>
          </div>
          <div className="py-6 sm:px-6">
            <Terminal className="w-5 h-5 text-emerald-400 mb-3" />
            <h2 className="text-sm font-semibold text-[#E6EDF3] mb-1.5">Diagnostics & Logs</h2>
            <p className="text-xs text-[#9BA7B4] leading-relaxed">
              Real static validation for AndroidManifest.xml, Gradle DSL, SDK targets, and unbalanced Kotlin/Java syntax.
            </p>
          </div>
          <div className="py-6 sm:px-6" id="frameworks">
            <Smartphone className="w-5 h-5 text-emerald-400 mb-3" />
            <h2 className="text-sm font-semibold text-[#E6EDF3] mb-1.5">APK & AAB Pipelines</h2>
            <p className="text-xs text-[#9BA7B4] leading-relaxed">
              Configure package ID, version codes, orientation, and target SDK, then export ready-to-compile Docker and CI bundles or attach a remote worker.
            </p>
          </div>
          <div className="py-6 sm:pl-6" id="security">
            <ShieldCheck className="w-5 h-5 text-emerald-400 mb-3" />
            <h2 className="text-sm font-semibold text-[#E6EDF3] mb-1.5">Isolated Signing Metadata</h2>
            <p className="text-xs text-[#9BA7B4] leading-relaxed">
              Passwords and private keys are never logged or stored in Firestore. Keystore specs store SHA-256 fingerprints only.
            </p>
          </div>
        </section>
      </main>

      <footer className="w-full max-w-[1280px] mx-auto px-6 md:px-10 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#7D8590]">
        <span>DROIDFORGE</span>
        <span>Private user workspaces backed by Google Sign-In and isolated build configs.</span>
      </footer>
    </div>
  );
}
