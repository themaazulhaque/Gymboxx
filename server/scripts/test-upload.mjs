/* --------------------------------------------------------------------------
   Upload workflow integration test.

   This test is intentionally opt-in. It requires a loopback development API,
   an `example.invalid` test account, and a unique UPLOAD_TEST_ID. Start that
   API with:

     UPLOAD_TEST_ID=<32 hex chars>
     UPLOAD_DIR=tmp/upload-test-<same id>/uploads
     MONGODB_URI=mongodb://127.0.0.1:27017/gymboxx_upload_test_<same id>
     JWT_SECRET=upload-test-<same id>

   Set the same values for this script, plus UPLOAD_TEST_ALLOW_RUN=1,
   UPLOAD_TEST_API_ORIGIN, UPLOAD_TEST_EMAIL and UPLOAD_TEST_PASSWORD.
   Uploaded files are confined to that ignored project-local test directory.
   The test removes only its own inputs and uploaded files there.
   -------------------------------------------------------------------------- */

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const ffmpegPath = require('ffmpeg-static');
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(scriptDir, '..');
const projectRoot = path.resolve(serverRoot, '..');
const projectTempRoot = path.join(serverRoot, 'tmp');
const siteVideo = path.join(projectRoot, 'web', 'public', 'assets', 'video', 'preview-vertical.mp4');

const record = (results, name, value) => results.push(`${name}: ${value}`);

const isSamePath = (left, right) =>
  path.resolve(left).toLowerCase() === path.resolve(right).toLowerCase();

const isStrictlyInside = (parent, child) => {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  return Boolean(relative) && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
};

function assertRealDirectory(directory, label) {
  const stat = fs.lstatSync(directory);
  if (!stat.isDirectory() || stat.isSymbolicLink()) {
    throw new Error(`${label} must be a real directory, not a link.`);
  }
  if (!isSamePath(fs.realpathSync(directory), directory)) {
    throw new Error(`${label} resolves outside its configured path.`);
  }
}

function getTestConfig() {
  if (process.env.UPLOAD_TEST_ALLOW_RUN !== '1') {
    throw new Error('Refusing to run: set UPLOAD_TEST_ALLOW_RUN=1 to opt in.');
  }

  const id = process.env.UPLOAD_TEST_ID || '';
  if (!/^[a-f\d]{32}$/i.test(id)) {
    throw new Error('UPLOAD_TEST_ID must be a unique 32-character hexadecimal id.');
  }

  const apiOrigin = process.env.UPLOAD_TEST_API_ORIGIN || '';
  let base;
  try {
    base = new URL(apiOrigin);
  } catch {
    throw new Error('UPLOAD_TEST_API_ORIGIN must be an explicit loopback HTTP origin.');
  }

  if (
    base.protocol !== 'http:' ||
    !['127.0.0.1', '[::1]'].includes(base.hostname) ||
    base.username ||
    base.password ||
    base.pathname !== '/' ||
    base.search ||
    base.hash
  ) {
    throw new Error('The upload integration test may target only a loopback HTTP origin.');
  }

  const email = process.env.UPLOAD_TEST_EMAIL || '';
  if (!/^[^\s@]+@example\.invalid$/i.test(email)) {
    throw new Error('UPLOAD_TEST_EMAIL must use the reserved example.invalid test domain.');
  }

  const password = process.env.UPLOAD_TEST_PASSWORD || '';
  if (password.length < 20) {
    throw new Error('UPLOAD_TEST_PASSWORD must be an explicit disposable test password of at least 20 characters.');
  }

  const expectedDatabase = `gymboxx_upload_test_${id}`;
  let databaseUri;
  try {
    databaseUri = new URL(process.env.MONGODB_URI || '');
  } catch {
    throw new Error('MONGODB_URI must target the isolated local upload-test database.');
  }
  if (
    databaseUri.protocol !== 'mongodb:' ||
    !['127.0.0.1', '[::1]'].includes(databaseUri.hostname) ||
    databaseUri.username ||
    databaseUri.password ||
    databaseUri.pathname !== `/${expectedDatabase}` ||
    databaseUri.search ||
    databaseUri.hash
  ) {
    throw new Error('MONGODB_URI must target the matching isolated loopback upload-test database.');
  }

  if (process.env.JWT_SECRET !== `upload-test-${id}`) {
    throw new Error('JWT_SECRET must be the disposable test value matching UPLOAD_TEST_ID.');
  }

  const expectedUploadDir = path.join('tmp', `upload-test-${id}`, 'uploads');
  const configuredUploadDir = process.env.UPLOAD_DIR || '';
  const uploadRoot = path.resolve(serverRoot, configuredUploadDir);
  const sandboxRoot = path.resolve(serverRoot, 'tmp', `upload-test-${id}`);

  if (
    !configuredUploadDir ||
    !isSamePath(uploadRoot, path.resolve(serverRoot, expectedUploadDir)) ||
    !isStrictlyInside(projectTempRoot, uploadRoot)
  ) {
    throw new Error('UPLOAD_DIR must point to this run’s unique server/tmp upload-test sandbox.');
  }

  return { id, base, email, password, sandboxRoot, uploadRoot };
}

function removeInputDirectory(directory, sandboxRoot) {
  if (
    !isStrictlyInside(sandboxRoot, directory) ||
    path.dirname(path.resolve(directory)) !== path.resolve(sandboxRoot) ||
    !path.basename(directory).startsWith('inputs-')
  ) {
    throw new Error('Refusing to remove an input directory outside this test sandbox.');
  }

  assertRealDirectory(directory, 'Input directory');
  fs.rmSync(directory, { recursive: true, force: false });
}

function removeUploadedFile(endpointPath, base, uploadRoot) {
  if (typeof endpointPath !== 'string') return;

  const endpoint = new URL(endpointPath, base);
  const match = /^\/uploads\/([^/]+)$/.exec(endpoint.pathname);
  if (
    endpoint.origin !== base.origin ||
    endpoint.search ||
    endpoint.hash ||
    !match
  ) {
    throw new Error('Refusing to clean an upload path outside the test API sandbox.');
  }

  const filename = decodeURIComponent(match[1]);
  if (!filename || filename === '.' || filename === '..' || filename !== path.basename(filename)) {
    throw new Error('Refusing to clean an invalid test upload filename.');
  }

  const target = path.resolve(uploadRoot, filename);
  if (path.dirname(target) !== path.resolve(uploadRoot) || !isStrictlyInside(uploadRoot, target)) {
    throw new Error('Refusing to clean a file outside the test upload directory.');
  }
  if (!fs.existsSync(target)) return;

  const stat = fs.lstatSync(target);
  if (!stat.isFile() || stat.isSymbolicLink() || !isSamePath(fs.realpathSync(target), target)) {
    throw new Error('Refusing to clean a non-regular test upload.');
  }
  fs.unlinkSync(target);
}

async function main() {
  const config = getTestConfig();
  const results = [];
  const uploadedPaths = [];
  const uploadRoot = config.uploadRoot;

  const healthResponse = await fetch(new URL('/health', config.base), { redirect: 'error' });
  assert.equal(healthResponse.status, 200, 'The disposable API health endpoint must respond with 200.');
  const health = await healthResponse.json();
  assert.equal(health.env, 'development', 'Refusing to test against a non-development API.');
  assert.equal(health.media, 'mock', 'Refusing to test against external media storage.');
  assert.equal(health.db?.status, 'connected', 'The disposable API database must be connected.');

  assertRealDirectory(projectTempRoot, 'Project temp root');
  assertRealDirectory(config.sandboxRoot, 'Upload test sandbox');
  assertRealDirectory(uploadRoot, 'Upload test storage');
  if (fs.readdirSync(uploadRoot).length > 0) {
    throw new Error('Refusing to run against a non-empty upload test storage directory.');
  }
  assert.ok(fs.existsSync(siteVideo), 'The repository video fixture is missing.');
  assert.ok(typeof ffmpegPath === 'string' && fs.existsSync(ffmpegPath), 'ffmpeg-static is unavailable.');

  const inputDir = fs.mkdtempSync(path.join(config.sandboxRoot, 'inputs-'));

  try {
    const login = await fetch(new URL('/api/auth/login', config.base), {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: config.email, password: config.password })
    });
    const loginData = await login.json();
    assert.equal(login.status, 200, `Test account login failed with HTTP ${login.status}.`);
    assert.equal(loginData.ok, true, 'The disposable API rejected the test account.');
    const setCookie = login.headers.get('set-cookie');
    assert.ok(setCookie, 'The disposable API did not set an authentication cookie.');
    const cookie = setCookie.split(';', 1)[0];
    record(results, 'test account login', 'passed');

    const still = path.join(inputDir, 'IMG_0001.JPG');
    fs.writeFileSync(
      still,
      await sharp({ create: { width: 640, height: 960, channels: 3, background: '#2f77b2' } }).jpeg().toBuffer()
    );

    const png = path.join(inputDir, 'photo.png');
    fs.writeFileSync(
      png,
      await sharp({ create: { width: 800, height: 600, channels: 3, background: '#c9f24f' } }).png().toBuffer()
    );

    const movSource = path.join(inputDir, 'IMG_0002.MOV');
    await new Promise((resolve, reject) => {
      const ffmpeg = spawn(
        ffmpegPath,
        ['-y', '-i', siteVideo, '-c', 'copy', '-f', 'mov', movSource],
        { windowsHide: true }
      );
      ffmpeg.once('error', reject);
      ffmpeg.once('close', code => {
        if (code === 0) resolve();
        else reject(new Error(`MOV fixture creation failed (ffmpeg exit ${code}).`));
      });
    });

    const mp4 = path.join(inputDir, 'IMG_0003.MP4');
    fs.copyFileSync(siteVideo, mp4);

    const heic = path.join(inputDir, 'IMG_0004.HEIC');
    fs.copyFileSync(still, heic);

    const liar = path.join(inputDir, 'not-a-video.mp4');
    fs.writeFileSync(liar, Buffer.from('not a video'));

    const doc = path.join(inputDir, 'notes.txt');
    fs.writeFileSync(doc, 'test file');

    const upload = async (filePath, label) => {
      const body = new FormData();
      body.append('file', new Blob([fs.readFileSync(filePath)]), path.basename(filePath));

      const response = await fetch(new URL('/api/upload', config.base), {
        method: 'POST',
        redirect: 'error',
        body,
        headers: { Cookie: cookie }
      });
      const data = await response.json();
      if (response.status === 201) {
        for (const uploadedPath of [data.path, data.original]) {
          if (uploadedPath) uploadedPaths.push(uploadedPath);
        }
      }
      record(results, label, `${response.status} ${data.ok ? 'ok' : 'rejected'}`);
      return { status: response.status, data };
    };

    const probe = async servedPath => {
      if (!servedPath) return { reachable: false, mime: null };
      const mediaUrl = new URL(servedPath, config.base);
      assert.equal(mediaUrl.origin, config.base.origin, 'Refusing a non-local media probe.');
      const response = await fetch(mediaUrl, { redirect: 'error' });
      return {
        reachable: response.status === 200,
        mime: response.headers.get('content-type')
      };
    };

    let failures = 0;
    const check = (name, passed) => {
      if (!passed) failures += 1;
      record(results, name, passed ? 'PASS' : 'FAIL');
    };

    const jpgUpload = await upload(still, 'JPG upload');
    const jpgProbe = await probe(jpgUpload.data.path);
    check('JPG stored and served without conversion', jpgUpload.status === 201 && jpgProbe.reachable &&
      jpgUpload.data.converted === false && jpgUpload.data.playable === true);

    const pngUpload = await upload(png, 'PNG upload');
    const pngProbe = await probe(pngUpload.data.path);
    check('PNG stored and served', pngUpload.status === 201 && pngProbe.reachable);

    const movUpload = await upload(movSource, 'MOV upload');
    const movProbe = await probe(movUpload.data.path);
    check('MOV converted to playable MP4 and original retained', movUpload.status === 201 &&
      movUpload.data.converted === true && movUpload.data.playable === true &&
      Boolean(movUpload.data.original) && movProbe.reachable);

    const mp4Upload = await upload(mp4, 'MP4 upload');
    const mp4Probe = await probe(mp4Upload.data.path);
    check('MP4 stored as-is', mp4Upload.status === 201 && mp4Probe.reachable &&
      mp4Upload.data.converted === false && mp4Upload.data.playable === true);

    const heicUpload = await upload(heic, 'HEIC-named JPEG upload');
    const heicProbe = await probe(heicUpload.data.path);
    check('HEIC-named JPEG detected by file content', heicUpload.status === 201 &&
      heicUpload.data.mime === 'image/jpeg' && heicProbe.reachable &&
      heicUpload.data.converted === false);

    const liarUpload = await upload(liar, 'Fake MP4 upload');
    check('Fake MP4 rejected', liarUpload.status === 415);

    const docUpload = await upload(doc, 'Unsupported file upload');
    check('Unsupported file rejected', docUpload.status >= 400);

    if (failures) process.exitCode = 1;
  } finally {
    try {
      for (const uploadedPath of uploadedPaths) {
        removeUploadedFile(uploadedPath, config.base, uploadRoot);
      }
    } finally {
      removeInputDirectory(inputDir, config.sandboxRoot);
    }
  }

  console.log('=== UPLOAD WORKFLOW TEST ===');
  console.log(results.join('\n'));
}

await main();
