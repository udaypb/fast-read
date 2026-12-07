import fs from 'node:fs';
import crypto from 'node:crypto';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const rootDir = process.cwd();
const outDir = path.join(rootDir, 'dist', 'ads', 'fastread-instagram-ad');
const audioPath = path.join(outDir, 'fastread-ad-audio.wav');
const videoNoAudioPath = path.join(outDir, 'fastread-ad-video-only.mp4');
const finalPath = path.join(outDir, 'fastread-instagram-ad.mp4');

const width = 1080;
const height = 1920;
const fps = 30;
const duration = 22;
const frameCount = duration * fps;
const introDuration = 2.15;
const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const vitePort = 4174;
const chromePort = 9223;

async function main() {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const vite = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', String(vitePort)], {
    cwd: rootDir,
    stdio: ['ignore', 'pipe', 'pipe']
  });

  const chromeUserDataDir = path.join(outDir, 'chrome-profile');
  let chrome;

  try {
    await waitForPort(vitePort, 45_000);

    chrome = spawn(chromePath, [
      '--headless=new',
      `--remote-debugging-port=${chromePort}`,
      `--user-data-dir=${chromeUserDataDir}`,
      '--hide-scrollbars',
      '--autoplay-policy=no-user-gesture-required',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-features=Translate,BackForwardCache',
      `--window-size=${width},${height}`,
      `http://127.0.0.1:${vitePort}/ad.html`
    ], { stdio: ['ignore', 'pipe', 'pipe'] });

    await waitForPort(chromePort, 45_000);
    const client = await connectToPage();
    await client.send('Page.enable');
    await client.send('Runtime.enable');
    await client.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
      screenWidth: width,
      screenHeight: height
    });
    await client.send('Page.navigate', { url: `http://127.0.0.1:${vitePort}/ad.html` });
    await waitForAdReady(client);

    await encodeVideo(client);
    client.close();

    writeAudio(audioPath);
    run('ffmpeg', [
      '-y',
      '-i', videoNoAudioPath,
      '-i', audioPath,
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-shortest',
      finalPath
    ]);

    console.log(finalPath);
  } finally {
    chrome?.kill('SIGTERM');
    vite.kill('SIGTERM');
  }
}

async function encodeVideo(client) {
  const ffmpeg = spawn('ffmpeg', [
    '-y',
    '-f', 'image2pipe',
    '-framerate', String(fps),
    '-vcodec', 'png',
    '-i', 'pipe:0',
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-profile:v', 'high',
    '-movflags', '+faststart',
    videoNoAudioPath
  ], { stdio: ['pipe', 'inherit', 'inherit'] });

  for (let i = 0; i < frameCount; i += 1) {
    const t = i / fps;
    await client.send('Runtime.evaluate', {
      expression: `window.__fastReadAdSetTime(${t.toFixed(5)})`,
      awaitPromise: true
    });
    await client.send('Animation.setPlaybackRate', { playbackRate: 1 });
    const screenshot = await client.send('Page.captureScreenshot', {
      format: 'png',
      fromSurface: true,
      captureBeyondViewport: false
    });
    if (!ffmpeg.stdin.write(Buffer.from(screenshot.data, 'base64'))) {
      await new Promise((resolve) => ffmpeg.stdin.once('drain', resolve));
    }
    if (i > 0 && i % 60 === 0) {
      console.log(`captured ${i}/${frameCount} frames`);
    }
  }

  ffmpeg.stdin.end();
  await new Promise((resolve, reject) => {
    ffmpeg.on('error', reject);
    ffmpeg.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg failed with exit code ${code}`));
    });
  });
}

async function connectToPage() {
  const pages = await getJson(`http://127.0.0.1:${chromePort}/json/list`);
  const page = pages.find((item) => item.type === 'page') ?? pages[0];
  if (!page?.webSocketDebuggerUrl) {
    throw new Error('Could not find Chrome page websocket.');
  }
  return new CdpClient(page.webSocketDebuggerUrl);
}

async function waitForAdReady(client) {
  const start = Date.now();
  while (Date.now() - start < 30_000) {
    const result = await client.send('Runtime.evaluate', {
      expression: 'Boolean(window.__fastReadAdReady)',
      returnByValue: true
    });
    if (result.result?.value === true) return;
    await sleep(250);
  }
  throw new Error('Timed out waiting for ad page readiness.');
}

class CdpClient {
  constructor(url) {
    this.nextId = 1;
    this.pending = new Map();
    this.ws = new MinimalWebSocket(url);
    this.openPromise = this.ws.open();
    this.ws.onMessage = (data) => {
      const message = JSON.parse(data);
      if (!message.id) return;
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      if (message.error) pending.reject(new Error(message.error.message));
      else pending.resolve(message.result);
    };
  }

  async send(method, params = {}) {
    await this.openPromise;
    const id = this.nextId++;
    const payload = JSON.stringify({ id, method, params });
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.sendText(payload);
    });
  }

  close() {
    this.ws.close();
  }
}

class MinimalWebSocket {
  constructor(url) {
    const parsed = new URL(url);
    this.host = parsed.hostname;
    this.port = Number(parsed.port || 80);
    this.path = `${parsed.pathname}${parsed.search}`;
    this.socket = net.connect(this.port, this.host);
    this.buffer = Buffer.alloc(0);
    this.handshakeDone = false;
    this.onMessage = null;
  }

  open() {
    return new Promise((resolve, reject) => {
      const key = crypto.randomBytes(16).toString('base64');
      const request = [
        `GET ${this.path} HTTP/1.1`,
        `Host: ${this.host}:${this.port}`,
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Key: ${key}`,
        'Sec-WebSocket-Version: 13',
        '',
        ''
      ].join('\r\n');

      const onData = (chunk) => {
        this.buffer = Buffer.concat([this.buffer, chunk]);
        if (!this.handshakeDone) {
          const headerEnd = this.buffer.indexOf('\r\n\r\n');
          if (headerEnd < 0) return;
          const header = this.buffer.subarray(0, headerEnd).toString('utf8');
          if (!header.includes(' 101 ')) {
            reject(new Error(`WebSocket handshake failed: ${header.split('\r\n')[0]}`));
            return;
          }
          this.handshakeDone = true;
          this.buffer = this.buffer.subarray(headerEnd + 4);
          resolve();
        }
        this.readFrames();
      };

      this.socket.on('data', onData);
      this.socket.once('connect', () => {
        this.socket.write(request);
      });
      this.socket.once('error', reject);
    });
  }

  sendText(text) {
    const payload = Buffer.from(text);
    const headerLength = payload.length < 126 ? 2 : payload.length <= 0xffff ? 4 : 10;
    const frame = Buffer.alloc(headerLength + 4 + payload.length);
    frame[0] = 0x81;
    if (payload.length < 126) {
      frame[1] = 0x80 | payload.length;
    } else if (payload.length <= 0xffff) {
      frame[1] = 0x80 | 126;
      frame.writeUInt16BE(payload.length, 2);
    } else {
      frame[1] = 0x80 | 127;
      frame.writeBigUInt64BE(BigInt(payload.length), 2);
    }
    const maskOffset = headerLength;
    const mask = crypto.randomBytes(4);
    mask.copy(frame, maskOffset);
    for (let i = 0; i < payload.length; i += 1) {
      frame[maskOffset + 4 + i] = payload[i] ^ mask[i % 4];
    }
    this.socket.write(frame);
  }

  readFrames() {
    while (this.buffer.length >= 2) {
      const byte1 = this.buffer[0];
      const byte2 = this.buffer[1];
      const opcode = byte1 & 0x0f;
      const masked = Boolean(byte2 & 0x80);
      let length = byte2 & 0x7f;
      let offset = 2;

      if (length === 126) {
        if (this.buffer.length < offset + 2) return;
        length = this.buffer.readUInt16BE(offset);
        offset += 2;
      } else if (length === 127) {
        if (this.buffer.length < offset + 8) return;
        length = Number(this.buffer.readBigUInt64BE(offset));
        offset += 8;
      }

      const maskOffset = masked ? 4 : 0;
      if (this.buffer.length < offset + maskOffset + length) return;

      let payload = this.buffer.subarray(offset + maskOffset, offset + maskOffset + length);
      if (masked) {
        const mask = this.buffer.subarray(offset, offset + 4);
        payload = Buffer.from(payload.map((byte, index) => byte ^ mask[index % 4]));
      }
      this.buffer = this.buffer.subarray(offset + maskOffset + length);

      if (opcode === 0x1) {
        this.onMessage?.(payload.toString('utf8'));
      } else if (opcode === 0x8) {
        this.close();
      }
    }
  }

  close() {
    this.socket.destroy();
  }
}

async function waitForPort(port, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await canConnect(port)) return;
    await sleep(250);
  }
  throw new Error(`Timed out waiting for port ${port}.`);
}

function canConnect(port) {
  return new Promise((resolve) => {
    const socket = net.connect(port, '127.0.0.1');
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
  });
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => {
        body += chunk;
      });
      response.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (error) {
          reject(error);
        }
      });
    }).on('error', reject);
  });
}

function writeAudio(filePath) {
  const sampleRate = 44100;
  const channels = 2;
  const samples = Math.floor(duration * sampleRate);
  const data = Buffer.alloc(samples * channels * 2);
  const bpm = 164;

  for (let i = 0; i < samples; i += 1) {
    const t = i / sampleRate;
    let v = 0;

    if (t < introDuration) {
      v += heartbeat(t, 0.22) * 0.7;
      v += heartbeat(t, 1.18) * 0.82;
      v += Math.sin(Math.PI * 2 * 58 * t) * envelope(t, 1.86, 0.22) * 0.25;
    } else {
      const musicT = t - introDuration;
      const beat = 60 / bpm;
      v += kick(musicT, beat) * 0.82;
      v += snare(musicT, beat) * 0.34;
      v += hat(musicT, beat / 2) * 0.13;
      v += bass(musicT, beat) * 0.24;
      v += pad(musicT) * 0.1;
      v *= 0.75 + Math.min(0.25, musicT / 3);
    }

    v = Math.max(-0.98, Math.min(0.98, v));
    const int = Math.round(v * 32767);
    data.writeInt16LE(int, i * 4);
    data.writeInt16LE(int, i * 4 + 2);
  }

  const header = wavHeader(data.length, sampleRate, channels);
  fs.writeFileSync(filePath, Buffer.concat([header, data]));
}

function heartbeat(t, start) {
  return (
    Math.sin(Math.PI * 2 * 52 * t) * envelope(t, start, 0.075) +
    Math.sin(Math.PI * 2 * 44 * t) * envelope(t, start + 0.17, 0.11) * 0.68
  );
}

function kick(t, beat) {
  const p = t % beat;
  return Math.sin(Math.PI * 2 * (78 - p * 90) * t) * Math.exp(-p * 24);
}

function snare(t, beat) {
  const p = (t + beat) % (beat * 2);
  if (p > 0.09) return 0;
  return noise(t) * Math.exp(-p * 28);
}

function hat(t, step) {
  const p = t % step;
  if (p > 0.035) return 0;
  return noise(t * 3.1) * Math.exp(-p * 80);
}

function bass(t, beat) {
  const notes = [55, 55, 65.41, 73.42, 49, 49, 73.42, 65.41];
  const idx = Math.floor(t / beat) % notes.length;
  return Math.sin(Math.PI * 2 * notes[idx] * t) * 0.72 + Math.sin(Math.PI * 2 * notes[idx] * 2 * t) * 0.18;
}

function pad(t) {
  return Math.sin(Math.PI * 2 * 220 * t) * 0.45 + Math.sin(Math.PI * 2 * 277.18 * t) * 0.32;
}

function envelope(t, start, length) {
  if (t < start || t > start + length) return 0;
  const p = (t - start) / length;
  return Math.sin(Math.PI * p) * Math.exp(-p * 2);
}

function noise(seed) {
  return Math.sin(seed * 127.1 + Math.sin(seed * 311.7) * 19.19);
}

function wavHeader(dataLength, sampleRate, channels) {
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const buffer = Buffer.alloc(44);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataLength, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(channels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bytesPerSample * 8, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataLength, 40);
  return buffer;
}

function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.status !== 0) {
    throw new Error(`${command} failed with exit code ${result.status}`);
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

await main();
