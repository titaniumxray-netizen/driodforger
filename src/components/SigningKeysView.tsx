import { useState } from 'react';
import { Copy, KeyRound, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { generateSigningFingerprint } from '../lib/api.ts';
import type { SigningKeyMetadata } from '../types/droidforge.ts';

interface SigningKeysViewProps {
  keys: SigningKeyMetadata[];
  onCreateKey: (input: {
    label: string;
    alias: string;
    algorithm: 'RSA' | 'EC';
    keySize: 256 | 384 | 2048 | 3072 | 4096;
    validityYears: number;
    subjectCN: string;
    subjectO?: string;
    subjectC?: string;
    fingerprintSha256: string;
    origin: 'generated_spec' | 'uploaded_metadata';
    hasKeystoreFile: boolean;
  }) => Promise<void>;
  onDeleteKey: (keyId: string) => Promise<void>;
}

export function SigningKeysView({ keys, onCreateKey, onDeleteKey }: SigningKeysViewProps) {
  const [label, setLabel] = useState('Production Release Key');
  const [alias, setAlias] = useState('release_key');
  const [algorithm, setAlgorithm] = useState<'RSA' | 'EC'>('RSA');
  const [keySize, setKeySize] = useState<256 | 384 | 2048 | 3072 | 4096>(2048);
  const [validityYears, setValidityYears] = useState(25);
  const [subjectCN, setSubjectCN] = useState('');
  const [subjectO, setSubjectO] = useState('');
  const [subjectC, setSubjectC] = useState('US');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedCmd, setGeneratedCmd] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleGenerateSpec = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setGeneratedCmd(null);
    if (!label.trim() || !subjectCN.trim()) {
      setError('Enter both a configuration label and Common Name (CN).');
      return;
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(alias.trim())) {
      setError('Key alias may contain only letters, numbers, hyphens, and underscores.');
      return;
    }
    setBusy(true);
    try {
      const { fingerprintSha256, keytoolCommand } = await generateSigningFingerprint({
        alias: alias.trim(),
        algorithm,
        keySize,
        validityYears,
        subjectCN: subjectCN.trim(),
        subjectO: subjectO.trim() || undefined,
        subjectC: subjectC.trim() || undefined,
      });
      await onCreateKey({
        label: label.trim(),
        alias: alias.trim(),
        algorithm,
        keySize,
        validityYears,
        subjectCN: subjectCN.trim(),
        subjectO: subjectO.trim() || undefined,
        subjectC: subjectC.trim() || undefined,
        fingerprintSha256,
        origin: 'generated_spec',
        hasKeystoreFile: false,
      });
      setGeneratedCmd(keytoolCommand);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create signing specification.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterExisting = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const buf = await file.arrayBuffer();
      const hash = await crypto.subtle.digest('SHA-256', buf);
      const bytes = Array.from(new Uint8Array(hash));
      const fingerprintSha256 = bytes
        .slice(0, 20)
        .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
        .join(':');
      const cleanLabel = file.name.replace(/\.(jks|keystore)$/i, '').slice(0, 60) || 'Imported Keystore';
      await onCreateKey({
        label: cleanLabel,
        alias: alias.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'release',
        algorithm: 'RSA',
        keySize: 2048,
        validityYears: 25,
        subjectCN: cleanLabel,
        fingerprintSha256,
        origin: 'uploaded_metadata',
        hasKeystoreFile: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not compute keystore fingerprint.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = () => {
    if (!generatedCmd) return;
    void navigator.clipboard.writeText(generatedCmd);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="max-w-[1100px] mx-auto flex flex-col gap-6">
      <div className="pb-5 border-b border-[#212A36]">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#E6EDF3]">
          Signing Keys
        </h1>
        <p className="text-sm text-[#9BA7B4] mt-1">
          Register Android release signing configurations without ever exposing passwords or private keys in logs or Firestore.
        </p>
      </div>

      <div className="flex items-start gap-3 p-4 rounded-xl bg-[#11161D] border border-[#212A36] text-xs text-[#9BA7B4]">
        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          DROIDFORGE enforces zero-secret persistence in Firestore. Only non-sensitive metadata (alias, algorithm, subject DN, and SHA-256 fingerprint) is stored here. Inject actual keystore passwords strictly into your isolated Docker worker or CI secret store at signing time.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleGenerateSpec}
          className="lg:col-span-5 bg-[#11161D] border border-[#212A36] rounded-xl p-5 flex flex-col gap-3.5 text-xs"
        >
          <h2 className="text-sm font-semibold text-[#E6EDF3] pb-2 border-b border-[#212A36]">
            New Signing Specification
          </h2>

          <div>
            <label className="block text-[#9BA7B4] mb-1">Configuration Label</label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              maxLength={80}
              className="w-full px-3 py-2 bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[#9BA7B4] mb-1">Key Alias</label>
              <input
                type="text"
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                maxLength={64}
                className="w-full px-3 py-2 font-mono bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3]"
              />
            </div>
            <div>
              <label className="block text-[#9BA7B4] mb-1">Validity (Years)</label>
              <input
                type="number"
                min={1}
                max={50}
                value={validityYears}
                onChange={(e) => setValidityYears(Number(e.target.value))}
                className="w-full px-3 py-2 font-mono tabular-nums bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[#9BA7B4] mb-1">Algorithm</label>
              <select
                value={algorithm}
                onChange={(e) => {
                  const alg = e.target.value as 'RSA' | 'EC';
                  setAlgorithm(alg);
                  setKeySize(alg === 'RSA' ? 2048 : 256);
                }}
                className="w-full px-3 py-2 bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3]"
              >
                <option value="RSA">RSA</option>
                <option value="EC">EC</option>
              </select>
            </div>
            <div>
              <label className="block text-[#9BA7B4] mb-1">Key Size</label>
              <select
                value={keySize}
                onChange={(e) => setKeySize(Number(e.target.value) as 256 | 384 | 2048 | 3072 | 4096)}
                className="w-full px-3 py-2 font-mono bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3]"
              >
                {algorithm === 'RSA' ? (
                  <>
                    <option value={2048}>2048 bit</option>
                    <option value={3072}>3072 bit</option>
                    <option value={4096}>4096 bit</option>
                  </>
                ) : (
                  <>
                    <option value={256}>256 bit</option>
                    <option value={384}>384 bit</option>
                  </>
                )}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-[#9BA7B4] mb-1">Common Name (CN)</label>
            <input
              type="text"
              value={subjectCN}
              onChange={(e) => setSubjectCN(e.target.value)}
              placeholder="Acme Mobile"
              className="w-full px-3 py-2 bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3]"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-[#9BA7B4] mb-1">Organization (O)</label>
              <input
                type="text"
                value={subjectO}
                onChange={(e) => setSubjectO(e.target.value)}
                placeholder="Acme Inc."
                className="w-full px-3 py-2 bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3]"
              />
            </div>
            <div>
              <label className="block text-[#9BA7B4] mb-1">Country</label>
              <input
                type="text"
                value={subjectC}
                maxLength={2}
                onChange={(e) => setSubjectC(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 font-mono bg-[#0B0F14] border border-[#2A3442] rounded-lg text-[#E6EDF3]"
              />
            </div>
          </div>

          {error && <p className="text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-lg transition-colors"
          >
            Generate Signing Config & Keytool Command
          </button>

          <label className="w-full py-2 text-xs font-medium text-[#C9D1D9] bg-[#18202B] hover:bg-[#222C3B] rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Fingerprint Existing .jks / .keystore (Local Only)
            <input
              type="file"
              accept=".jks,.keystore"
              className="sr-only"
              onChange={(e) => void handleRegisterExisting(e.target.files?.[0])}
            />
          </label>
        </form>

        <div className="lg:col-span-7 flex flex-col gap-5">
          {generatedCmd && (
            <div className="bg-[#11161D] border border-emerald-500/30 rounded-xl p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-emerald-300">
                  Run locally or inside your build worker to mint the .jks file
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 text-xs text-[#C9D1D9] hover:text-white"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="p-3 rounded-lg bg-[#0B0F14] font-mono text-[11px] text-[#E6EDF3] overflow-x-auto">
                {generatedCmd}
              </pre>
            </div>
          )}

          <div className="bg-[#11161D] border border-[#212A36] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#212A36]">
              <h2 className="text-sm font-semibold text-[#E6EDF3]">
                Saved Configurations ({keys.length})
              </h2>
            </div>
            {keys.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#9BA7B4]">
                <KeyRound className="w-6 h-6 text-[#6E7A89] mx-auto mb-2" />
                No signing configurations saved yet.
              </div>
            ) : (
              <div className="divide-y divide-[#212A36]">
                {keys.map((k) => (
                  <div key={k.id} className="px-5 py-4 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#E6EDF3]">{k.label}</p>
                      <p className="text-xs text-[#9BA7B4] mt-0.5">
                        Alias <span className="font-mono text-[#E6EDF3]">{k.alias}</span> · {k.algorithm} {k.keySize}-bit · {k.validityYears} yrs
                      </p>
                      <p className="text-[11px] font-mono text-[#7D8590] mt-1 break-all">
                        SHA-256: {k.fingerprintSha256}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteKey(k.id)}
                      className="p-1.5 text-[#7D8590] hover:text-red-400 hover:bg-red-500/10 rounded"
                      aria-label={`Delete ${k.label}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
