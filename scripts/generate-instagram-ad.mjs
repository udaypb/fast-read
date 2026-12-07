import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createCanvas } from '@napi-rs/canvas';

const rootDir = process.cwd();
const outDir = path.join(rootDir, 'dist', 'ads', 'fastread-instagram-ad');
const audioPath = path.join(outDir, 'fastread-ad-audio.wav');
const videoNoAudioPath = path.join(outDir, 'fastread-ad-video-only.mp4');
const finalPath = path.join(outDir, 'fastread-instagram-ad.mp4');

const width = 1080;
const height = 1920;
const fps = 30;
const reelOneDuration = 22;
const duration = 26;
const frameCount = duration * fps;
const introDuration = 0;
const beatDrop = introDuration;
const anchorColor = '#f43f5e';
const reelScrollStart = 21.15;
const reelScrollDuration = 0.95;
const reelScrollEnd = reelScrollStart + reelScrollDuration;

const adWords = [
  { text: 'You', wpm: 150 },
  { text: 'are', wpm: 150 },
  { text: 'reading', wpm: 150 },
  { text: 'this', wpm: 150 },
  { text: 'at', wpm: 150 },
  { text: '150', wpm: 150, accent: true },
  { text: 'words', wpm: 150 },
  { text: 'per', wpm: 150 },
  { text: 'minute.', wpm: 150 },
  { text: 'Feels', wpm: 150 },
  { text: 'normal,', wpm: 150 },
  { text: 'right?', wpm: 150 },
  { text: 'Now', wpm: 200 },
  { text: 'speed', wpm: 200 },
  { text: 'it', wpm: 200 },
  { text: 'up.', wpm: 200 },
  { text: '200', wpm: 200, accent: true },
  { text: 'words', wpm: 200 },
  { text: 'per', wpm: 200 },
  { text: 'minute.', wpm: 200 },
  { text: '250', wpm: 250, accent: true },
  { text: 'words', wpm: 250 },
  { text: 'per', wpm: 250 },
  { text: 'minute.', wpm: 250 },
  { text: 'readfast.live', wpm: 250, accent: true },
  { text: 'guides', wpm: 250 },
  { text: 'your', wpm: 250 },
  { text: 'eyes.', wpm: 250 },
  { text: 'Paste', wpm: 250 },
  { text: 'any', wpm: 250 },
  { text: 'text.', wpm: 250 },
  { text: 'Upload', wpm: 250 },
  { text: 'a', wpm: 250 },
  { text: 'PDF.', wpm: 250 },
  { text: 'Your', wpm: 250 },
  { text: 'stuff', wpm: 250 },
  { text: 'stays', wpm: 250 },
  { text: 'in', wpm: 250 },
  { text: 'your', wpm: 250 },
  { text: 'browser.', wpm: 250 },
  { text: 'Turn', wpm: 250 },
  { text: 'long', wpm: 250 },
  { text: 'text', wpm: 250 },
  { text: 'into', wpm: 250 },
  { text: 'reels.', wpm: 250, accent: true },
  { text: 'Come', wpm: 250 },
  { text: 'back', wpm: 250 },
  { text: 'later.', wpm: 250 },
  { text: 'Your', wpm: 250 },
  { text: 'reels', wpm: 250, accent: true },
  { text: 'are', wpm: 250 },
  { text: 'still', wpm: 250 },
  { text: 'there.', wpm: 250 },
  { text: 'Articles.', wpm: 250 },
  { text: 'PDFs.', wpm: 250 },
  { text: 'Emails.', wpm: 250 },
  { text: 'Study', wpm: 250 },
  { text: 'notes.', wpm: 250 },
  { text: 'Work', wpm: 250 },
  { text: 'docs.', wpm: 250 },
  { text: 'Less', wpm: 250 },
  { text: 'scrolling.', wpm: 250 },
  { text: 'More', wpm: 250 },
  { text: 'focus.', wpm: 250 },
  { text: 'Create', wpm: 250 },
  { text: 'reels.', wpm: 250, accent: true },
  { text: 'Keep', wpm: 250 },
  { text: 'reading.', wpm: 250 },
];

const timeline = buildTimeline(adWords, beatDrop + 0.28);

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const canvas = createCanvas(width, height);
const ctx = canvas.getContext('2d');

await encodeVideoFromCanvas();

writeAudio(audioPath);

run('ffmpeg', [
  '-y',
  '-i', videoNoAudioPath,
  '-i', audioPath,
  '-c:v', 'copy',
  '-c:a', 'aac',
  '-b:a', '192k',
  '-shortest',
  finalPath,
]);

console.log(finalPath);

async function encodeVideoFromCanvas() {
  const ffmpeg = spawn('ffmpeg', [
    '-y',
    '-f', 'rawvideo',
    '-pix_fmt', 'rgba',
    '-s', `${width}x${height}`,
    '-r', String(fps),
    '-i', 'pipe:0',
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-profile:v', 'high',
    '-movflags', '+faststart',
    videoNoAudioPath,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });

  for (let i = 0; i < frameCount; i += 1) {
    const t = i / fps;
    drawFrame(ctx, t);
    const imageData = ctx.getImageData(0, 0, width, height);
    if (!ffmpeg.stdin.write(Buffer.from(imageData.data))) {
      await new Promise((resolve) => ffmpeg.stdin.once('drain', resolve));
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

function buildTimeline(words, start) {
  const items = [];
  let cursor = start;
  for (const word of words) {
    const seconds = 60 / word.wpm;
    items.push({ ...word, start: cursor, end: cursor + seconds });
    cursor += seconds;
  }
  return items;
}

function drawFrame(context, t) {
  context.reset?.();
  context.globalAlpha = 1;
  context.globalCompositeOperation = 'source-over';
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.shadowBlur = 0;
  context.shadowColor = 'transparent';
  context.clearRect(0, 0, width, height);
  if (t < beatDrop) {
    drawIntro(context, t);
    return;
  }

  if (t < reelScrollStart) {
    drawDarkCircularBackground(context, t - beatDrop);
    drawReel(context, t, getReelOneProgress(t));
    return;
  }

  if (t < reelScrollEnd) {
    const p = easeInOut(Math.min(1, Math.max(0, (t - reelScrollStart) / reelScrollDuration)));
    context.save();
    context.translate(0, -p * height);
    drawDarkCircularBackground(context, t - beatDrop);
    drawReel(context, reelScrollStart, getReelOneProgress(reelScrollStart));
    context.restore();

    context.save();
    context.translate(0, (1 - p) * height);
    drawAuroraLakeBackground(context, t - beatDrop);
    drawTryItNowReel(context, t, p);
    context.restore();
    return;
  }

  drawAuroraLakeBackground(context, t - beatDrop);
  drawTryItNowReel(context, t, 1);
}

function drawIntro(context, t) {
  context.fillStyle = '#fbfbf8';
  context.fillRect(0, 0, width, height);

  const pulse = 1 + Math.sin(t * Math.PI * 8) * 0.012;
  const phrases = ['Get ready', 'to discover', 'your true', 'reading speed'];
  const phrase = phrases[Math.min(phrases.length - 1, Math.floor(t / 0.42))];
  const local = (t % 0.42) / 0.42;
  const alpha = Math.sin(local * Math.PI);

  context.save();
  context.translate(width / 2, height / 2);
  context.scale(pulse, pulse);
  context.globalAlpha = Math.max(0.2, alpha);
  context.fillStyle = '#1f2327';
  context.font = '700 84px Avenir Next, Helvetica, Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(phrase, 0, -24);
  context.globalAlpha = 1;
  context.font = '500 34px Avenir Next, Helvetica, Arial, sans-serif';
  context.fillStyle = 'rgba(31, 35, 39, 0.54)';
  context.fillText('with readfast.live', 0, 68);
  context.restore();

  drawHeartbeatLine(context, t);
}

function drawHeartbeatLine(context, t) {
  const y = height * 0.68;
  context.strokeStyle = 'rgba(37, 41, 45, 0.34)';
  context.lineWidth = 5;
  context.beginPath();
  for (let x = 120; x <= width - 120; x += 12) {
    const p = (x - 120) / (width - 240);
    const beat = Math.sin((p * 6 - t * 4) * Math.PI);
    const spike = Math.pow(Math.max(0, beat), 18) * 78;
    const yy = y - spike + Math.sin(p * Math.PI * 18 - t * 10) * 5;
    if (x === 120) context.moveTo(x, yy);
    else context.lineTo(x, yy);
  }
  context.stroke();
}

function drawDarkCircularBackground(context, t) {
  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, '#071116');
  gradient.addColorStop(0.38, '#0d181c');
  gradient.addColorStop(0.72, '#101019');
  gradient.addColorStop(1, '#050607');
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);

  context.save();
  context.translate(width / 2, height / 2);
  for (let i = 0; i < 15; i += 1) {
    const radius = 190 + i * 78 + Math.sin(t * 0.9 + i) * 18;
    const spin = t * (0.16 + i * 0.006) + i * 0.48;
    context.rotate(spin);
    context.beginPath();
    context.arc(0, 0, radius, 0.12, Math.PI * 1.72);
    const red = 70 + i * 6 + (i % 4) * 8;
    const green = 150 + i * 4;
    const blue = 160 + i * 5 + (i % 3) * 12;
    context.strokeStyle = `rgba(${red}, ${green}, ${blue}, ${0.12 - i * 0.004})`;
    context.lineWidth = 3 + (i % 3);
    context.shadowColor = 'rgba(68, 224, 199, 0.25)';
    context.shadowBlur = 18;
    context.stroke();
    context.rotate(-spin);
  }
  context.restore();

  for (let i = 0; i < 72; i += 1) {
    const p = i * 97.13;
    const x = width * ((Math.sin(p + t * 0.18) + 1) / 2);
    const y = height * ((Math.cos(p * 0.71 + t * 0.14) + 1) / 2);
    const size = 1.4 + ((i * 11) % 24) / 10;
    context.fillStyle = i % 3 === 0
      ? `rgba(249, 226, 176, ${0.05 + (i % 5) * 0.012})`
      : `rgba(210, 246, 235, ${0.055 + (i % 5) * 0.016})`;
    context.beginPath();
    context.arc(x, y, size, 0, Math.PI * 2);
    context.fill();
  }
}

function drawAuroraLakeBackground(context, t) {
  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#061016');
  sky.addColorStop(0.28, '#092030');
  sky.addColorStop(0.58, '#0b1820');
  sky.addColorStop(1, '#030607');
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);

  context.save();
  context.globalCompositeOperation = 'screen';
  for (let i = 0; i < 7; i += 1) {
    const bandY = 160 + i * 54 + Math.sin(t * 0.8 + i * 1.7) * 18;
    const band = context.createLinearGradient(0, bandY - 80, width, bandY + 170);
    const alpha = 0.14 - i * 0.01;
    band.addColorStop(0, `rgba(46, 220, 174, 0)`);
    band.addColorStop(0.24, `rgba(46, 220, 174, ${alpha})`);
    band.addColorStop(0.52, `rgba(116, 98, 235, ${alpha * 0.78})`);
    band.addColorStop(0.78, `rgba(244, 116, 180, ${alpha * 0.48})`);
    band.addColorStop(1, `rgba(244, 116, 180, 0)`);
    context.fillStyle = band;
    context.beginPath();
    context.moveTo(-80, bandY);
    for (let x = -80; x <= width + 80; x += 54) {
      const y = bandY
        + Math.sin(x * 0.009 + t * 0.9 + i) * (34 + i * 5)
        + Math.cos(x * 0.014 - t * 0.55 + i * 2) * 18;
      context.lineTo(x, y);
    }
    context.lineTo(width + 80, bandY + 210);
    context.lineTo(-80, bandY + 170);
    context.closePath();
    context.filter = 'blur(14px)';
    context.fill();
    context.filter = 'none';
  }
  context.restore();

  const horizonY = 1068;
  const mountain = context.createLinearGradient(0, 760, 0, horizonY + 80);
  mountain.addColorStop(0, 'rgba(8, 21, 27, 0.52)');
  mountain.addColorStop(1, 'rgba(2, 7, 9, 0.94)');
  context.fillStyle = mountain;
  context.beginPath();
  context.moveTo(0, horizonY);
  context.lineTo(0, 910);
  context.lineTo(150, 812);
  context.lineTo(285, 908);
  context.lineTo(430, 776);
  context.lineTo(615, 944);
  context.lineTo(760, 835);
  context.lineTo(930, 930);
  context.lineTo(width, 868);
  context.lineTo(width, horizonY);
  context.closePath();
  context.fill();

  const lake = context.createLinearGradient(0, horizonY, 0, height);
  lake.addColorStop(0, '#0a2025');
  lake.addColorStop(0.4, '#081119');
  lake.addColorStop(1, '#030506');
  context.fillStyle = lake;
  context.fillRect(0, horizonY, width, height - horizonY);

  context.save();
  context.globalAlpha = 0.5;
  for (let i = 0; i < 20; i += 1) {
    const y = horizonY + 34 + i * 34;
    const lineW = 280 + (i % 5) * 86;
    const x = width / 2 - lineW / 2 + Math.sin(t * 0.55 + i) * 42;
    context.strokeStyle = i % 3 === 0
      ? 'rgba(82, 222, 190, 0.16)'
      : 'rgba(248, 226, 176, 0.1)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + lineW, y + Math.sin(t + i) * 3);
    context.stroke();
  }
  context.restore();

  for (let i = 0; i < 64; i += 1) {
    const p = i * 83.71;
    const x = width * ((Math.sin(p + t * 0.12) + 1) / 2);
    const y = height * 0.08 + height * 0.46 * ((Math.cos(p * 0.73 + t * 0.08) + 1) / 2);
    const size = 1.2 + ((i * 7) % 18) / 10;
    context.fillStyle = `rgba(226, 250, 245, ${0.06 + (i % 4) * 0.018})`;
    context.beginPath();
    context.arc(x, y, size, 0, Math.PI * 2);
    context.fill();
  }

  const vignette = context.createRadialGradient(width / 2, height * 0.5, 130, width / 2, height * 0.5, 980);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(0.72, 'rgba(0, 0, 0, 0.15)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.62)');
  context.fillStyle = vignette;
  context.fillRect(0, 0, width, height);
}

function drawReel(context, t, progressOverride = null) {
  const current = getCurrentWord(t);
  const progress = progressOverride ?? getReelOneProgress(t);
  const appear = easeOut(Math.min(1, (t - beatDrop) / 0.46));
  const frameNumber = Math.min(timeline.length, Math.max(1, timeline.findIndex((item) => t < item.end) + 1 || timeline.length));

  context.save();
  context.globalAlpha = appear;
  context.translate(0, (1 - appear) * 48);

  drawAppOverlays(context, current, progress, frameNumber);
  drawReaderWindow(context, current, t);
  if (t < 17.3) {
    drawFeatureStrip(context, t);
  } else {
    drawProductFinale(context, t, progress);
  }
  context.restore();
}

function getReelOneProgress(t) {
  return Math.min(1, Math.max(0, (t - beatDrop) / (reelOneDuration - beatDrop)));
}

function drawAppOverlays(context, current, progress, frameNumber) {
  drawUploadSwitcher(context);
  drawBackgroundControl(context);
  drawPercentRing(context, progress);
  drawSpeedStepper(context, current?.wpm ?? 250);
  drawTransportControls(context);
  drawBottomProgress(context, progress, frameNumber);
}

function drawTryItNowReel(context, t, appear) {
  const progress = Math.min(1, Math.max(0, (t - reelScrollEnd) / (duration - reelScrollEnd)));
  const pulse = 1 + Math.sin(t * Math.PI * 2.2) * 0.012;

  context.save();
  context.globalAlpha = Math.max(0.08, appear);
  drawUploadSwitcher(context, 'readfast.live', '2/2');
  drawBackgroundControl(context, 'Aurora Lake');
  drawPercentRing(context, progress);
  drawSpeedStepper(context, 250);
  drawTransportControls(context);
  drawBottomProgress(context, progress, 1);

  const panelW = 812;
  const panelH = 860;
  const panelX = (width - panelW) / 2;
  const panelY = 510;

  context.save();
  context.shadowColor = 'rgba(0, 0, 0, 0.35)';
  context.shadowBlur = 36;
  context.fillStyle = 'rgba(3, 10, 13, 0.58)';
  roundedRect(context, panelX, panelY, panelW, panelH, 38);
  context.fill();
  context.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  context.lineWidth = 2;
  context.stroke();
  context.restore();

  context.fillStyle = 'rgba(220, 250, 244, 0.72)';
  context.font = '800 28px Avenir Next, Helvetica, Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('Your next reading reel is ready', width / 2, panelY + 138);

  context.save();
  context.translate(width / 2, panelY + 360);
  context.scale(pulse, pulse);
  context.font = '900 108px Iowan Old Style, Palatino, Times New Roman, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.shadowColor = 'rgba(100,235,210,0.26)';
  context.shadowBlur = 22;
  drawAnchoredWord(context, 'Try it now.', 0, 0, panelW - 140, '#f7fffc');
  context.restore();

  context.fillStyle = 'rgba(220, 250, 244, 0.76)';
  context.font = '800 30px Avenir Next, Helvetica, Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('Upload. Create reels. Keep reading.', width / 2, panelY + 538, panelW - 130);

  context.fillStyle = '#f9e2b0';
  roundedRect(context, panelX + 120, panelY + 630, panelW - 240, 92, 46);
  context.fill();
  context.fillStyle = '#101817';
  context.font = '900 34px Avenir Next, Helvetica, Arial, sans-serif';
  context.fillText('Try readfast.live today', width / 2, panelY + 676);
  context.restore();
}

function drawReaderWindow(context, current, t) {
  const winW = 680;
  const winH = 190;
  const winX = (width - winW) / 2;
  const winY = 784;
  const nextWordIndex = timeline.findIndex((item) => t < item.end);
  const wordIndex = nextWordIndex >= 0 ? nextWordIndex : timeline.length - 1;
  const playedProgress = timeline.length > 1 ? Math.min(1, wordIndex / (timeline.length - 1)) : 0;

  context.save();
  context.fillStyle = 'rgba(255, 255, 255, 0.62)';
  context.font = '800 23px Avenir Next, Helvetica, Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.shadowColor = 'rgba(0, 0, 0, 0.28)';
  context.shadowBlur = 12;
  context.fillText('readfast.live', width / 2, winY - 72);
  context.restore();

  context.save();
  context.shadowColor = 'rgba(0, 0, 0, 0.28)';
  context.shadowBlur = 34;
  const focusGradient = context.createLinearGradient(winX, winY + 20, winX + winW, winY + winH - 20);
  focusGradient.addColorStop(0, 'rgba(5, 12, 18, 0.34)');
  focusGradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.07)');
  focusGradient.addColorStop(1, 'rgba(5, 12, 18, 0.34)');
  context.fillStyle = focusGradient;
  roundedRect(context, winX, winY, winW, winH, 8);
  context.fill();
  context.restore();

  drawReaderBar(context, winX, winY, winW, 'top');
  drawReaderBar(context, winX, winY + winH - 2, winW, 'bottom');
  drawReaderPlayedProgress(context, winX, winY + winH + 7, winW, playedProgress);

  const word = current?.text ?? 'readfast.live';
  const scale = 1 + Math.sin((t % 0.22) * Math.PI / 0.22) * 0.018;
  context.save();
  context.translate(width / 2, winY + winH / 2);
  context.scale(scale, scale);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `${word.length > 9 ? '800 86px' : '800 104px'} Iowan Old Style, Palatino, Times New Roman, serif`;
  context.fillStyle = current?.accent ? '#f9e2b0' : '#f7fffc';
  context.shadowColor = current?.accent ? 'rgba(249,226,176,0.42)' : 'rgba(100,235,210,0.26)';
  context.shadowBlur = 22;
  drawAnchoredWord(context, word, 0, -2, winW - 140, current?.accent ? '#f9e2b0' : '#f7fffc');
  context.restore();

  const phrase = getNearbyPhrase(t);
  context.font = '700 30px Avenir Next, Helvetica, Arial, sans-serif';
  context.fillStyle = 'rgba(231, 250, 246, 0.66)';
  context.textAlign = 'center';
  if (t < 17.3) {
    context.fillText(phrase, width / 2, winY + winH + 62, winW + 120);
  }
}

function drawFeatureStrip(context, t) {
  const features = [
    ['Private uploads', 8.1],
    ['Browser saved', 8.65],
    ['Reel-by-reel', 9.2],
    ['PDFs', 9.75],
    ['Study notes', 10.3],
  ];
  const baseY = 1118;
  context.font = '600 34px Avenir Next, Helvetica, Arial, sans-serif';
  context.textAlign = 'center';
  for (let i = 0; i < features.length; i += 1) {
    const [label, start] = features[i];
    const a = easeOut(Math.min(1, Math.max(0, (t - start) / 0.35)));
    const x = 184 + (i % 2) * 366;
    const y = baseY + Math.floor(i / 2) * 82;
    context.globalAlpha = a;
    drawPill(context, x, y + (1 - a) * 14, 300, 54, label, 27);
    context.globalAlpha = 1;
  }
}

function drawProductFinale(context, t, progress) {
  const a = easeOut(Math.min(1, Math.max(0, (t - 17.3) / 0.55)));
  const panelX = 86;
  const panelY = 1070;
  const panelW = width - 172;
  const panelH = 604;
  const cardW = 230;
  const cardH = 224;
  const cardY = 1198;
  const cardGap = (panelW - 88 - cardW * 3) / 2;
  const firstCardX = panelX + 44;
  const secondCardX = firstCardX + cardW + cardGap;
  const thirdCardX = secondCardX + cardW + cardGap;
  const arrowW = 42;
  const arrowY = cardY + cardH / 2 - 2;
  const firstArrowX = firstCardX + cardW + (cardGap - arrowW) / 2;
  const secondArrowX = secondCardX + cardW + (cardGap - arrowW) / 2;

  context.save();
  context.globalAlpha = a;

  context.fillStyle = 'rgba(2, 8, 10, 0.6)';
  roundedRect(context, panelX, panelY, panelW, panelH, 34);
  context.fill();
  context.strokeStyle = 'rgba(255, 255, 255, 0.13)';
  context.lineWidth = 2;
  context.stroke();

  context.textAlign = 'center';
  context.fillStyle = 'rgba(245, 255, 252, 0.94)';
  context.font = '800 42px Avenir Next, Helvetica, Arial, sans-serif';
  context.fillText('Create reading reels in seconds', width / 2, 1140, width - 190);

  drawProductCard(context, firstCardX, cardY, cardW, cardH, '1', 'Upload', ['Paste text', 'or add a PDF'], t, 17.55);
  drawProductArrow(context, firstArrowX, arrowY, arrowW, t, 17.95);
  drawProductCard(context, secondCardX, cardY, cardW, cardH, '2', 'Create', ['readfast.live', 'creates reels'], t, 18.25);
  drawProductArrow(context, secondArrowX, arrowY, arrowW, t, 18.65);
  drawProductCard(context, thirdCardX, cardY, cardW, cardH, '3', 'Save', ['Reel groups', 'stay ready'], t, 18.95);

  drawSavedReelShelf(context, t, progress);

  context.fillStyle = 'rgba(220, 250, 244, 0.72)';
  context.font = '700 25px Avenir Next, Helvetica, Arial, sans-serif';
  context.fillText('Your content stays in your browser.', width / 2, 1528, width - 220);

  context.fillStyle = '#f9e2b0';
  roundedRect(context, 236, 1576, width - 472, 86, 43);
  context.fill();
  context.fillStyle = '#101817';
  context.font = '800 31px Avenir Next, Helvetica, Arial, sans-serif';
  context.textBaseline = 'middle';
  context.fillText('Try readfast.live today', width / 2, 1619);
  context.restore();
}

function getCurrentWord(t) {
  return timeline.find((item) => t >= item.start && t < item.end) ?? timeline[timeline.length - 1];
}

function getNearbyPhrase(t) {
  if (t < 4.9) return 'Start comfortable. Then raise the pace.';
  if (t < 7.25) return 'readfast.live keeps the rhythm clear.';
  if (t < 10.7) return 'Upload text or PDFs and read them privately.';
  if (t < 14.2) return 'Long content becomes simple reading reels.';
  if (t < 17.4) return 'Come back later. Your reels are still there.';
  return 'Read more in less time.';
}

function drawPill(context, x, y, w, h, label, fontSize = 30) {
  context.save();
  context.fillStyle = 'rgba(8, 8, 8, 0.48)';
  context.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  context.lineWidth = 2;
  roundedRect(context, x, y, w, h, h / 2);
  context.fill();
  context.stroke();
  context.fillStyle = 'rgba(241, 255, 251, 0.9)';
  context.font = `800 ${fontSize}px Avenir Next, Helvetica, Arial, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(label, x + w / 2, y + h / 2 + 1, w - 34);
  context.restore();
}

function drawReaderBar(context, x, y, w, position) {
  context.save();
  context.fillStyle = 'rgba(18, 20, 21, 0.74)';
  context.shadowColor = 'rgba(0, 0, 0, 0.28)';
  context.shadowBlur = 5;
  context.fillRect(x, y, w, 2.5);
  context.fillStyle = anchorColor;
  const tickX = x + w / 2 - 2;
  const tickY = position === 'top' ? y : y - 17;
  roundedRect(context, tickX, tickY, 4, 18, 2);
  context.fill();
  context.restore();
}

function drawReaderPlayedProgress(context, x, y, w, progress) {
  context.save();
  context.globalAlpha = 0.68;
  context.fillStyle = 'rgba(255, 255, 255, 0.14)';
  roundedRect(context, x, y, w, 2.5, 2);
  context.fill();
  context.fillStyle = '#f9e2b0';
  roundedRect(context, x, y, w * Math.max(0, Math.min(1, progress)), 2.5, 2);
  context.fill();
  context.restore();
}

function drawAnchoredWord(context, word, x, y, maxWidth, fillColor) {
  const anchorIndex = getAnchorIndex(word);
  if (anchorIndex < 0) {
    context.fillStyle = fillColor;
    context.fillText(word, x, y, maxWidth);
    return;
  }

  const before = word.slice(0, anchorIndex);
  const anchor = word.slice(anchorIndex, anchorIndex + 1);
  const after = word.slice(anchorIndex + 1);
  const totalWidth = Math.min(maxWidth, context.measureText(word).width);
  const startX = x - totalWidth / 2;

  context.textAlign = 'left';
  context.fillStyle = fillColor;
  context.fillText(before, startX, y);
  const beforeWidth = context.measureText(before).width;
  context.fillStyle = anchorColor;
  context.fillText(anchor, startX + beforeWidth, y);
  const anchorWidth = context.measureText(anchor).width;
  context.fillStyle = fillColor;
  context.fillText(after, startX + beforeWidth + anchorWidth, y);
}

function getAnchorIndex(word) {
  const indexes = [];
  for (let i = 0; i < word.length; i += 1) {
    if (/[A-Za-z0-9]/.test(word[i])) indexes.push(i);
  }
  if (indexes.length === 0) return -1;
  return indexes[Math.min(indexes.length - 1, Math.floor(indexes.length * 0.36))];
}

function drawProductCard(context, x, y, w, h, step, title, lines, t, start) {
  const a = easeOut(Math.min(1, Math.max(0, (t - start) / 0.42)));
  context.save();
  context.globalAlpha *= a;
  context.translate(0, (1 - a) * 18);
  const gradient = context.createLinearGradient(x, y, x + w, y + h);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0.045)');
  context.fillStyle = gradient;
  context.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  context.lineWidth = 2;
  roundedRect(context, x, y, w, h, 26);
  context.fill();
  context.stroke();

  context.fillStyle = '#f9e2b0';
  context.beginPath();
  context.arc(x + 45, y + 45, 24, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#101817';
  context.font = '800 24px Avenir Next, Helvetica, Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(step, x + 45, y + 46);

  context.fillStyle = 'rgba(246, 255, 252, 0.96)';
  context.font = '800 31px Avenir Next, Helvetica, Arial, sans-serif';
  context.fillText(title, x + w / 2, y + 99);
  context.fillStyle = 'rgba(220, 250, 244, 0.68)';
  context.font = '700 20px Avenir Next, Helvetica, Arial, sans-serif';
  lines.forEach((line, index) => {
    context.fillText(line, x + w / 2, y + 143 + index * 28, w - 38);
  });
  context.restore();
}

function drawProductArrow(context, x, y, w, t, start) {
  const a = easeOut(Math.min(1, Math.max(0, (t - start) / 0.35)));
  context.save();
  context.globalAlpha *= a;
  context.strokeStyle = 'rgba(249, 226, 176, 0.82)';
  context.lineWidth = 5;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(x + w, y);
  context.lineTo(x + w - 14, y - 13);
  context.moveTo(x + w, y);
  context.lineTo(x + w - 14, y + 13);
  context.stroke();
  context.restore();
}

function drawSavedReelShelf(context, t, progress) {
  const a = easeOut(Math.min(1, Math.max(0, (t - 19.25) / 0.5)));
  context.save();
  context.globalAlpha *= a;
  const y = 1452;
  const labels = ['PDF Reel', 'Notes Reel', 'Article Reel'];
  for (let i = 0; i < labels.length; i += 1) {
    const x = 160 + i * 255;
    context.fillStyle = `rgba(${42 + i * 24}, ${190 - i * 18}, ${174 + i * 18}, 0.18)`;
    context.strokeStyle = 'rgba(255, 255, 255, 0.13)';
    roundedRect(context, x, y, 210, 34, 17);
    context.fill();
    context.stroke();
    context.fillStyle = 'rgba(245, 255, 252, 0.82)';
    context.font = '800 17px Avenir Next, Helvetica, Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(labels[i], x + 105, y + 18);
  }
  context.restore();
}

function drawUploadSwitcher(context, groupName = 'readfast.live', count = '1/1') {
  const shellW = 392;
  const shellH = 54;
  const x = (width - shellW) / 2;
  const y = 118;
  context.save();
  context.fillStyle = 'rgba(10, 10, 10, 0.68)';
  context.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  context.lineWidth = 1.4;
  roundedRect(context, x, y, shellW, shellH, shellH / 2);
  context.fill();
  context.stroke();
  context.fillStyle = 'rgba(255, 255, 255, 0.52)';
  context.font = '800 18px Avenir Next, Helvetica, Arial, sans-serif';
  context.textAlign = 'left';
  context.textBaseline = 'middle';
  context.fillText('REEL', x + 24, y + shellH / 2 + 1);
  context.fillStyle = 'rgba(255, 255, 255, 0.92)';
  context.font = '800 25px Avenir Next, Helvetica, Arial, sans-serif';
  context.fillText(groupName, x + 104, y + shellH / 2 + 1, 205);
  context.fillStyle = 'rgba(249, 226, 176, 0.72)';
  context.textAlign = 'right';
  context.font = '800 18px Avenir Next, Helvetica, Arial, sans-serif';
  context.fillText(count, x + shellW - 24, y + shellH / 2 + 1);
  context.restore();
}

function drawBackgroundControl(context, label = 'Calm Color') {
  const cx = width - 72;
  const cy = 58;
  context.save();
  context.translate(cx, cy);
  context.fillStyle = 'rgba(8, 8, 8, 0.48)';
  context.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  context.lineWidth = 1.6;
  context.shadowColor = 'rgba(0, 0, 0, 0.34)';
  context.shadowBlur = 22;
  context.beginPath();
  context.arc(0, 0, 34, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  context.lineWidth = 2;
  context.beginPath();
  context.arc(0, 0, 15, -0.8, 2.6);
  context.moveTo(10, -16);
  context.lineTo(18, -16);
  context.lineTo(18, -8);
  context.stroke();
  context.restore();

  context.save();
  context.fillStyle = 'rgba(255, 255, 255, 0.94)';
  context.font = '800 15px Avenir Next, Helvetica, Arial, sans-serif';
  context.textAlign = 'center';
  context.fillText('BACKGROUND', cx, cy + 56);
  context.fillStyle = 'rgba(255, 255, 255, 0.68)';
  context.font = '800 14px Avenir Next, Helvetica, Arial, sans-serif';
  context.fillText(label, cx, cy + 78);
  context.restore();
}

function drawPercentRing(context, progress) {
  const cx = width - 66;
  const cy = height - 150;
  const radius = 35;
  context.save();
  context.lineWidth = 8;
  context.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  context.beginPath();
  context.arc(cx, cy, radius, 0, Math.PI * 2);
  context.stroke();
  context.strokeStyle = '#f9e2b0';
  context.beginPath();
  context.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
  context.stroke();
  context.fillStyle = 'rgba(8, 8, 8, 0.58)';
  context.beginPath();
  context.arc(cx, cy, radius - 11, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = 'rgba(255, 255, 255, 0.94)';
  context.font = '800 18px Avenir Next, Helvetica, Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(`${Math.round(progress * 100)}%`, cx, cy + 1);
  context.restore();
}

function drawSpeedStepper(context, wpm) {
  const w = 318;
  const h = 84;
  const x = (width - w) / 2;
  const y = height - 210;
  context.save();
  context.fillStyle = 'rgba(8, 8, 8, 0.48)';
  context.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  context.lineWidth = 1.8;
  roundedRect(context, x, y, w, h, h / 2);
  context.fill();
  context.stroke();
  drawCircleButton(context, x + 49, y + h / 2, '-', 24, 25);
  drawCircleButton(context, x + w - 49, y + h / 2, '+', 25, 25);
  context.fillStyle = 'rgba(255, 255, 255, 0.94)';
  context.font = '800 27px Avenir Next, Helvetica, Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(`${wpm} WPM`, x + w / 2, y + h / 2 + 1);
  context.restore();
}

function drawTransportControls(context) {
  const y = height - 72;
  drawSeekButton(context, width / 2 - 148, y, -1);
  drawSeekButton(context, width / 2 + 148, y, 1);

  context.save();
  context.fillStyle = '#f9e2b0';
  context.shadowColor = 'rgba(249, 226, 176, 0.4)';
  context.shadowBlur = 24;
  context.beginPath();
  context.arc(width / 2, y, 43, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#181818';
  context.beginPath();
  context.moveTo(width / 2 - 9, y - 16);
  context.lineTo(width / 2 - 9, y + 16);
  context.lineTo(width / 2 + 16, y);
  context.closePath();
  context.fill();
  context.restore();
}

function drawBottomProgress(context, progress, frameNumber) {
  context.save();
  context.fillStyle = 'rgba(255, 255, 255, 0.14)';
  context.fillRect(0, height - 4, width, 4);
  context.fillStyle = '#f9e2b0';
  context.fillRect(0, height - 4, width * progress, 4);
  context.fillStyle = 'rgba(255, 255, 255, 0.6)';
  context.font = '600 22px Avenir Next, Helvetica, Arial, sans-serif';
  context.textAlign = 'left';
  context.fillText(`${frameNumber} / ${timeline.length}`, 16, height - 17);
  context.restore();
}

function drawCircleButton(context, cx, cy, label, fontSize, radius = 16) {
  context.save();
  context.fillStyle = 'rgba(255, 255, 255, 0.08)';
  context.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  context.lineWidth = 1.4;
  context.beginPath();
  context.arc(cx, cy, radius, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.fillStyle = 'rgba(255, 255, 255, 0.94)';
  context.font = `800 ${fontSize}px Avenir Next, Helvetica, Arial, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(label, cx, cy + (label === '+' ? 0 : -1));
  context.restore();
}

function drawSeekButton(context, cx, cy, direction) {
  context.save();
  context.fillStyle = 'rgba(8, 8, 8, 0.48)';
  context.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  context.lineWidth = 1.6;
  context.beginPath();
  context.arc(cx, cy, 34, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.strokeStyle = 'rgba(255, 255, 255, 0.94)';
  context.lineWidth = 2;
  context.beginPath();
  context.arc(cx, cy, 16, direction < 0 ? -0.2 : Math.PI + 0.2, direction < 0 ? Math.PI * 1.35 : Math.PI * 2.35);
  context.stroke();
  context.beginPath();
  if (direction < 0) {
    context.moveTo(cx - 16, cy - 15);
    context.lineTo(cx - 16, cy - 4);
    context.lineTo(cx - 5, cy - 4);
  } else {
    context.moveTo(cx + 16, cy - 15);
    context.lineTo(cx + 16, cy - 4);
    context.lineTo(cx + 5, cy - 4);
  }
  context.stroke();
  context.restore();
}

function roundedRect(context, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + w, y, x + w, y + h, radius);
  context.arcTo(x + w, y + h, x, y + h, radius);
  context.arcTo(x, y + h, x, y, radius);
  context.arcTo(x, y, x + w, y, radius);
  context.closePath();
}

function easeOut(x) {
  return 1 - Math.pow(1 - x, 3);
}

function easeInOut(x) {
  return x < 0.5
    ? 4 * x * x * x
    : 1 - Math.pow(-2 * x + 2, 3) / 2;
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

    if (t < beatDrop) {
      v += heartbeat(t, 0.22) * 0.7;
      v += heartbeat(t, 1.18) * 0.82;
      v += Math.sin(Math.PI * 2 * 58 * t) * envelope(t, 1.86, 0.22) * 0.25;
    } else {
      const musicT = t - beatDrop;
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
