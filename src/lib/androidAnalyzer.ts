import type {
  AndroidFramework,
  BuildDiagnostic,
  ProjectAnalysisResult,
} from '../types/droidforge.ts';

export interface AnalyzableFile {
  path: string;
  content: string;
  isBinary?: boolean;
}

export function detectLanguageFromPath(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.kt') || lower.endsWith('.kts')) return 'kotlin';
  if (lower.endsWith('.java')) return 'java';
  if (lower.endsWith('.xml')) return 'xml';
  if (lower.endsWith('.gradle')) return 'groovy';
  if (lower.endsWith('.dart')) return 'dart';
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'typescript';
  if (lower.endsWith('.js') || lower.endsWith('.jsx') || lower.endsWith('.mjs')) return 'javascript';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.yaml') || lower.endsWith('.yml')) return 'yaml';
  if (lower.endsWith('.properties') || lower.endsWith('.pro')) return 'ini';
  if (lower.endsWith('.md')) return 'markdown';
  if (lower.endsWith('.sh')) return 'shell';
  if (lower.endsWith('.css')) return 'css';
  if (lower.endsWith('.html')) return 'html';
  if (lower.endsWith('dockerfile')) return 'dockerfile';
  return 'plaintext';
}

export function normalizeProjectPath(rawPath: string): string | null {
  const cleaned = rawPath.replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!cleaned) return null;
  if (cleaned.includes('\0')) return null;
  const parts = cleaned.split('/').filter((segment) => segment.length > 0 && segment !== '.');
  if (parts.length === 0) return null;
  if (parts.some((segment) => segment === '..')) return null;
  return parts.join('/');
}

export function pathToFileId(filePath: string): string {
  const safe = filePath
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  // Simple deterministic hash suffix to avoid collisions
  let hash = 0;
  for (let i = 0; i < filePath.length; i += 1) {
    hash = (hash * 31 + filePath.charCodeAt(i)) >>> 0;
  }
  const suffix = hash.toString(36);
  const maxPrefix = Math.max(8, 120 - suffix.length - 1);
  return `${safe.slice(0, maxPrefix) || 'file'}_${suffix}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0.0s';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const mins = Math.floor(seconds / 60);
  const rem = Math.round(seconds % 60);
  return `${mins}m ${rem}s`;
}

export function redactSecrets(input: string): string {
  return input
    .replace(/(storePassword|keyPassword|KEYSTORE_PASSWORD|KEY_PASSWORD|password|secret)\s*([=:])\s*(['"]?)[^\s'"]+\3/gi, '$1$2$3[REDACTED]$3')
    .replace(/(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi, '$1[REDACTED]');
}

export const FRAMEWORK_LABELS: Record<AndroidFramework, string> = {
  kotlin: 'Native Kotlin',
  java: 'Native Java',
  flutter: 'Flutter',
  'react-native': 'React Native',
  capacitor: 'Capacitor',
  ionic: 'Ionic',
  gradle: 'Gradle Android',
};

function findFile(files: AnalyzableFile[], predicate: (p: string) => boolean): AnalyzableFile | undefined {
  return files.find((f) => predicate(f.path.toLowerCase()));
}

function findLineNumber(content: string, needle: RegExp): number | undefined {
  const lines = content.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    if (needle.test(lines[i])) return i + 1;
  }
  return undefined;
}

export function analyzeAndroidProject(files: AnalyzableFile[]): ProjectAnalysisResult {
  const lowerPaths = files.map((f) => f.path.toLowerCase());
  const pubspec = findFile(files, (p) => p.endsWith('pubspec.yaml'));
  const packageJson = findFile(files, (p) => p.endsWith('package.json') && !p.includes('node_modules/'));
  const capacitorConfig = findFile(files, (p) => /capacitor\.config\.(ts|js|json)$/.test(p));
  const ionicConfig = findFile(files, (p) => p.endsWith('ionic.config.json'));
  const manifestFile = findFile(files, (p) => p.endsWith('androidmanifest.xml'));
  const appGradle = findFile(
    files,
    (p) => (p.endsWith('app/build.gradle.kts') || p.endsWith('app/build.gradle')) && !p.includes('node_modules/'),
  ) ?? findFile(files, (p) => p.endsWith('build.gradle.kts') || p.endsWith('build.gradle'));
  const rootGradle = findFile(files, (p) => p === 'build.gradle.kts' || p === 'build.gradle');
  const wrapperProps = findFile(files, (p) => p.endsWith('gradle-wrapper.properties'));
  const stringsXml = findFile(files, (p) => p.endsWith('res/values/strings.xml'));
  const ktFile = findFile(files, (p) => p.endsWith('.kt') && p.includes('mainactivity'));
  const javaFile = findFile(files, (p) => p.endsWith('.java') && p.includes('mainactivity'));

  let framework: AndroidFramework = 'gradle';
  let confidence = 65;

  if (pubspec) {
    framework = 'flutter';
    confidence = 96;
  } else if (ionicConfig) {
    framework = 'ionic';
    confidence = 94;
  } else if (capacitorConfig) {
    framework = 'capacitor';
    confidence = 93;
  } else if (packageJson && /"react-native"\s*:/.test(packageJson.content)) {
    framework = 'react-native';
    confidence = 95;
  } else if (lowerPaths.some((p) => p.endsWith('.kt')) || (appGradle && /kotlin\.android|kotlin\("android"\)/.test(appGradle.content))) {
    framework = 'kotlin';
    confidence = 92;
  } else if (lowerPaths.some((p) => p.endsWith('.java'))) {
    framework = 'java';
    confidence = 90;
  }

  let packageName = 'com.example.droidapp';
  let appName = 'DroidForge App';
  let versionName = '1.0.0';
  let versionCode = 1;
  let minSdk = 24;
  let targetSdk = 35;
  let detectedGradleVersion = '8.9';
  let detectedAgpVersion = '8.7.2';
  const dependencies: string[] = [];
  const diagnostics: BuildDiagnostic[] = [];

  if (appGradle) {
    const idMatch = appGradle.content.match(/(?:applicationId|namespace)\s*=?\s*["']([a-zA-Z][a-zA-Z0-9_.]*)["']/);
    if (idMatch && idMatch[1].includes('.')) packageName = idMatch[1];

    const vNameMatch = appGradle.content.match(/versionName\s*=?\s*["']([^"']+)["']/);
    if (vNameMatch) versionName = vNameMatch[1];

    const vCodeMatch = appGradle.content.match(/versionCode\s*=?\s*(\d+)/);
    if (vCodeMatch) versionCode = Math.max(1, parseInt(vCodeMatch[1], 10));

    const minMatch = appGradle.content.match(/minSdk(?:Version)?\s*=?\s*(\d+)/);
    if (minMatch) minSdk = Math.min(36, Math.max(21, parseInt(minMatch[1], 10)));

    const targetMatch = appGradle.content.match(/(?:targetSdk|compileSdk)(?:Version)?\s*=?\s*(\d+)/);
    if (targetMatch) targetSdk = Math.min(36, Math.max(minSdk, parseInt(targetMatch[1], 10)));

    const depMatches = appGradle.content.matchAll(/(?:implementation|api|ksp|kapt)\s*\(?\s*["']([^"']+:[^"']+)["']/g);
    for (const m of depMatches) {
      if (dependencies.length < 24 && !dependencies.includes(m[1])) {
        dependencies.push(m[1]);
      }
    }
  }

  if (pubspec) {
    const nameMatch = pubspec.content.match(/^name:\s*([a-zA-Z0-9_]+)/m);
    if (nameMatch) appName = nameMatch[1].replace(/_/g, ' ');
    const verMatch = pubspec.content.match(/^version:\s*([0-9.]+)\+(\d+)/m);
    if (verMatch) {
      versionName = verMatch[1];
      versionCode = Math.max(1, parseInt(verMatch[2], 10));
    }
  }

  if (packageJson) {
    try {
      const parsed = JSON.parse(packageJson.content) as {
        name?: string;
        version?: string;
        dependencies?: Record<string, string>;
      };
      if (parsed.name && appName === 'DroidForge App') appName = parsed.name;
      if (parsed.version && versionName === '1.0.0') versionName = parsed.version;
      if (parsed.dependencies) {
        Object.entries(parsed.dependencies)
          .slice(0, 12)
          .forEach(([dep, ver]) => {
            const label = `${dep}@${ver}`;
            if (!dependencies.includes(label)) dependencies.push(label);
          });
      }
    } catch {
      diagnostics.push({
        severity: 'error',
        stage: 'preparing',
        file: packageJson.path,
        message: 'Invalid JSON syntax in package.json.',
        cause: 'Malformed JSON prevents dependency resolution.',
        suggestion: 'Fix missing commas, quotes, or trailing commas in package.json.',
      });
    }
  }

  if (stringsXml) {
    const appNameMatch = stringsXml.content.match(/<string\s+name=["']app_name["'][^>]*>([^<]+)<\/string>/);
    if (appNameMatch) appName = appNameMatch[1].trim();
  }

  if (wrapperProps) {
    const gradleMatch = wrapperProps.content.match(/gradle-([0-9.]+)-/);
    if (gradleMatch) detectedGradleVersion = gradleMatch[1];
  }

  if (rootGradle) {
    const agpMatch = rootGradle.content.match(/(?:com\.android\.application["']?\s*(?:version\s*["']|:)\s*|gradle:)([0-9.]+)/);
    if (agpMatch) detectedAgpVersion = agpMatch[1];
  }

  const detectedEntry =
    ktFile?.path ??
    javaFile?.path ??
    findFile(files, (p) => p.endsWith('lib/main.dart'))?.path ??
    findFile(files, (p) => p.endsWith('app.tsx') || p.endsWith('app.js'))?.path ??
    manifestFile?.path ??
    appGradle?.path ??
    files[0]?.path ??
    '';

  // --- Static Validation Checks (Real diagnostics, never fabricated) ---
  if (!appGradle && framework !== 'flutter') {
    diagnostics.push({
      severity: 'error',
      stage: 'preparing',
      message: 'Missing module build.gradle or build.gradle.kts configuration.',
      cause: 'Gradle cannot locate Android SDK levels, dependencies, or applicationId.',
      suggestion: 'Add an app/build.gradle.kts file defining compileSdk, defaultConfig, and Android plugin.',
    });
  }

  if (!manifestFile) {
    diagnostics.push({
      severity: 'error',
      stage: 'preparing',
      message: 'AndroidManifest.xml was not detected in the project tree.',
      cause: 'Every Android APK or AAB requires a manifest declaring activities and permissions.',
      suggestion: 'Create app/src/main/AndroidManifest.xml with a launcher activity intent filter.',
    });
  } else {
    const m = manifestFile.content;
    if (!m.includes('<manifest') || !m.includes('</manifest>')) {
      diagnostics.push({
        severity: 'error',
        stage: 'preparing',
        file: manifestFile.path,
        line: findLineNumber(m, /<manifest/),
        message: 'AndroidManifest.xml appears truncated or missing closing </manifest> tag.',
        cause: 'XML syntax error will fail AAPT2 resource merging.',
        suggestion: 'Ensure the manifest opens with <manifest ...> and closes with </manifest>.',
      });
    }
    if (!m.includes('android.intent.action.MAIN') || !m.includes('android.intent.category.LAUNCHER')) {
      diagnostics.push({
        severity: 'warning',
        stage: 'compiling',
        file: manifestFile.path,
        message: 'No LAUNCHER intent filter found in AndroidManifest.xml.',
        cause: 'The app may install without appearing in the Android home screen drawer.',
        suggestion: 'Add android.intent.action.MAIN and android.intent.category.LAUNCHER inside your main <activity>.',
      });
    }
    if (targetSdk >= 31 && /<intent-filter>/.test(m) && !/android:exported=/.test(m)) {
      diagnostics.push({
        severity: 'error',
        stage: 'packaging',
        file: manifestFile.path,
        line: findLineNumber(m, /<activity/),
        message: 'Activity with intent-filter is missing android:exported attribute (required for API 31+).',
        cause: 'Android 12+ manifest merger rejects components with intent filters lacking explicit exported flag.',
        suggestion: 'Add android:exported="true" to the launcher <activity> element.',
      });
    }
  }

  if (targetSdk < 34) {
    diagnostics.push({
      severity: 'warning',
      stage: 'packaging',
      file: appGradle?.path,
      line: appGradle ? findLineNumber(appGradle.content, /targetSdk/) : undefined,
      message: `targetSdk (${targetSdk}) is below Google Play requirement (API 34/35).`,
      cause: 'Google Play Console requires recent targetSdk levels for new submissions.',
      suggestion: 'Increase targetSdk and compileSdk to 35 in your module Gradle configuration.',
    });
  }

  if (minSdk > targetSdk) {
    diagnostics.push({
      severity: 'error',
      stage: 'preparing',
      file: appGradle?.path,
      message: `minSdk (${minSdk}) cannot exceed targetSdk (${targetSdk}).`,
      cause: 'Invalid SDK range causes Gradle configuration failure.',
      suggestion: 'Lower minSdk (recommended 24) or raise targetSdk to 35.',
    });
  }

  // Check for accidentally committed plaintext keystore passwords
  for (const file of files) {
    if (file.isBinary) continue;
    if (/(storePassword|keyPassword)\s*=\s*["'][^"']+["']/i.test(file.content) && !file.content.includes('System.getenv')) {
      diagnostics.push({
        severity: 'warning',
        stage: 'signing',
        file: file.path,
        line: findLineNumber(file.content, /(storePassword|keyPassword)\s*=/i),
        message: 'Hardcoded signing password detected in project file.',
        cause: 'Committed keystore credentials risk exposing your release signing identity.',
        suggestion: 'Replace literal passwords with System.getenv("KEYSTORE_PASSWORD") and manage keys in Signing Keys.',
      });
    }
  }

  // Quick Kotlin/Java brace balance check
  for (const file of files) {
    if (file.isBinary) continue;
    if (file.path.endsWith('.kt') || file.path.endsWith('.java')) {
      const openCount = (file.content.match(/{/g) || []).length;
      const closeCount = (file.content.match(/}/g) || []).length;
      if (openCount !== closeCount) {
        diagnostics.push({
          severity: 'error',
          stage: 'compiling',
          file: file.path,
          message: `Unbalanced braces detected (${openCount} "{" vs ${closeCount} "}").`,
          cause: 'Syntax error will halt kotlinc/javac compilation.',
          suggestion: 'Review class and method blocks in the Code Editor to close every brace.',
        });
      }
    }
  }

  return {
    framework,
    confidence,
    packageName,
    appName,
    versionName,
    versionCode,
    minSdk,
    targetSdk,
    detectedEntry,
    detectedGradleVersion,
    detectedAgpVersion,
    dependencies,
    diagnostics,
  };
}
