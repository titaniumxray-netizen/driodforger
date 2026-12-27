import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import express from 'express';
import JSZip from 'jszip';
import multer from 'multer';

const execFileAsync = promisify(execFile);
const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024, files: 1 },
});

const WORKER_TOKEN = (process.env.DROIDFORGE_WORKER_TOKEN || '').trim();
const BUILD_TIMEOUT_MS = 12 * 60 * 1000;

function checkAuth(req, res, next) {
  if (!WORKER_TOKEN) return next();
  const header = req.headers.authorization || '';
  if (header !== `Bearer ${WORKER_TOKEN}`) {
    return res.status(401).json({ error: 'Unauthorized worker request.' });
  }
  return next();
}

function safeResolve(baseDir, rawEntryPath) {
  const normalized = path.posix.normalize(String(rawEntryPath || '').replace(/\\/g, '/')).replace(/^\/+/, '');
  if (!normalized || normalized.includes('..') || normalized.includes('\0')) return null;
  const resolved = path.resolve(baseDir, normalized);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  return resolved;
}

function findArtifact(searchRoot, extension) {
  if (!fs.existsSync(searchRoot)) return null;
  const stack = [searchRoot];
  const candidates = [];
  while (stack.length > 0) {
    const dir = stack.pop();
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.name.toLowerCase().endsWith(extension)) {
        candidates.push(full);
      }
    }
  }
  if (candidates.length === 0) return null;
  // Prefer non-unsigned if multiple exist
  const preferred = candidates.find((p) => !p.includes('unsigned')) || candidates[0];
  return preferred;
}

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    androidHome: Boolean(process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT),
  });
});

app.post('/build', checkAuth, upload.single('project'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Missing project ZIP archive.' });
  }

  let config = {};
  try {
    config = JSON.parse(req.body?.config || '{}');
  } catch {
    return res.status(400).json({ error: 'Invalid build config JSON.' });
  }

  const outputFormat = config.outputFormat === 'aab' ? 'aab' : 'apk';
  const buildType = config.buildType === 'release' ? 'release' : 'debug';
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), `droidforge-${crypto.randomBytes(4).toString('hex')}-`));

  try {
    // Extract uploaded project safely
    const zip = await JSZip.loadAsync(req.file.buffer);
    const names = Object.keys(zip.files);
    for (const name of names) {
      const entry = zip.files[name];
      if (entry.dir) continue;
      const target = safeResolve(workDir, name);
      if (!target) continue;
      fs.mkdirSync(path.dirname(target), { recursive: true });
      const data = await entry.async('nodebuffer');
      fs.writeFileSync(target, data);
    }

    // Determine Gradle task
    const hasFlutter = fs.existsSync(path.join(workDir, 'pubspec.yaml'));
    const gradlewPath = path.join(workDir, 'gradlew');
    let cmd = 'gradle';
    let args = [];

    if (hasFlutter) {
      cmd = 'flutter';
      args = ['build', outputFormat === 'aab' ? 'appbundle' : 'apk', `--${buildType}`];
    } else {
      const task =
        outputFormat === 'aab'
          ? buildType === 'release'
            ? ':app:bundleRelease'
            : ':app:bundleDebug'
          : buildType === 'release'
            ? ':app:assembleRelease'
            : ':app:assembleDebug';
      if (fs.existsSync(gradlewPath)) {
        fs.chmodSync(gradlewPath, 0o755);
        cmd = gradlewPath;
      }
      args = ['--no-daemon', task];
    }

    await execFileAsync(cmd, args, {
      cwd: workDir,
      timeout: BUILD_TIMEOUT_MS,
      maxBuffer: 10 * 1024 * 1024,
      env: { ...process.env },
    });

    const outputsDir = hasFlutter
      ? path.join(workDir, 'build', 'app', 'outputs')
      : path.join(workDir, 'app', 'build', 'outputs');
    const artifactPath = findArtifact(outputsDir, outputFormat === 'aab' ? '.aab' : '.apk');
    if (!artifactPath) {
      return res.status(500).json({ error: `Gradle completed but no .${outputFormat} artifact was found.` });
    }

    const artifactBuf = fs.readFileSync(artifactPath);
    res.setHeader(
      'Content-Type',
      outputFormat === 'aab' ? 'application/octet-stream' : 'application/vnd.android.package-archive',
    );
    res.setHeader('Content-Disposition', `attachment; filename="app-${buildType}.${outputFormat}"`);
    return res.send(artifactBuf);
  } catch (err) {
    const stderr = typeof err?.stderr === 'string' ? err.stderr.slice(-1500) : '';
    const message = err instanceof Error ? err.message : 'Android compilation failed.';
    return res.status(500).json({
      error: `${message}${stderr ? `\n${stderr}` : ''}`.slice(0, 2000),
    });
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
});

const port = Number(process.env.PORT || 8080);
app.listen(port, '0.0.0.0', () => {
  console.log(`DROIDFORGE build worker listening on :${port}`);
});
