import './styles/main.css';

import type { Reel } from './api/types';
import { groupTokens } from './reader/Grouper';
import { tokenize } from './reader/Tokenizer';
import { DisplayMode, ReelsPlayer } from './ui/ReelsPlayer';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) {
  throw new Error('App container not found');
}

const INTRO_DURATION = 2.15;
const READ_START = INTRO_DURATION + 0.28;
const DURATION = 22;

const adWords = [
  { text: 'You', wpm: 150 },
  { text: 'are', wpm: 150 },
  { text: 'reading', wpm: 150 },
  { text: 'this', wpm: 150 },
  { text: 'at', wpm: 150 },
  { text: '150', wpm: 150 },
  { text: 'words', wpm: 150 },
  { text: 'per', wpm: 150 },
  { text: 'minute.', wpm: 150 },
  { text: 'Feels', wpm: 150 },
  { text: 'natural,', wpm: 150 },
  { text: 'right?', wpm: 150 },
  { text: 'Now', wpm: 200 },
  { text: 'try', wpm: 200 },
  { text: '200', wpm: 200 },
  { text: 'words', wpm: 200 },
  { text: 'per', wpm: 200 },
  { text: 'minute.', wpm: 200 },
  { text: 'Ready', wpm: 250 },
  { text: 'for', wpm: 250 },
  { text: '250?', wpm: 250 },
  { text: 'FastRead', wpm: 250 },
  { text: 'keeps', wpm: 250 },
  { text: 'your', wpm: 250 },
  { text: 'eyes', wpm: 250 },
  { text: 'centered.', wpm: 250 },
  { text: 'Paste', wpm: 250 },
  { text: 'text.', wpm: 250 },
  { text: 'Upload', wpm: 250 },
  { text: 'PDFs.', wpm: 250 },
  { text: 'Your', wpm: 250 },
  { text: 'uploads', wpm: 250 },
  { text: 'stay', wpm: 250 },
  { text: 'in', wpm: 250 },
  { text: 'your', wpm: 250 },
  { text: 'browser.', wpm: 250 },
  { text: 'Long', wpm: 250 },
  { text: 'content', wpm: 250 },
  { text: 'becomes', wpm: 250 },
  { text: 'simple', wpm: 250 },
  { text: 'reading', wpm: 250 },
  { text: 'reels.', wpm: 250 },
  { text: 'Come', wpm: 250 },
  { text: 'back', wpm: 250 },
  { text: 'later.', wpm: 250 },
  { text: 'Your', wpm: 250 },
  { text: 'reels', wpm: 250 },
  { text: 'are', wpm: 250 },
  { text: 'still', wpm: 250 },
  { text: 'there.', wpm: 250 },
  { text: 'Articles.', wpm: 250 },
  { text: 'Emails.', wpm: 250 },
  { text: 'Notes.', wpm: 250 },
  { text: 'Work', wpm: 250 },
  { text: 'docs.', wpm: 250 },
  { text: 'Less', wpm: 250 },
  { text: 'scrolling.', wpm: 250 },
  { text: 'More', wpm: 250 },
  { text: 'focus.', wpm: 250 },
  { text: 'Try', wpm: 250 },
  { text: 'FastRead', wpm: 250 },
  { text: 'today.', wpm: 250 }
];

const adText = adWords.map((word) => word.text).join(' ');
const frames = groupTokens(tokenize(adText), 1);
const timeline = buildTimeline(adWords, READ_START);

document.documentElement.dataset.textTone = 'light';
document.body.dataset.textTone = 'light';
document.documentElement.classList.add('tone-light');
document.body.classList.add('tone-light', 'mode-portrait', 'intro-active');

const introTextWrapper = document.createElement('div');
introTextWrapper.className = 'intro-text-wrapper ad-intro-wrapper';
const introTextEl = document.createElement('div');
introTextEl.className = 'intro-text ad-intro-text';
introTextWrapper.append(introTextEl);
app.append(introTextWrapper);

const reelsPlayer = new ReelsPlayer(app);
reelsPlayer.setMode(DisplayMode.Portrait);
reelsPlayer.setTextTone('light');
reelsPlayer.setDeleteEnabled(false);
reelsPlayer.setLoading(false);
reelsPlayer.setBackgroundCycleState('Rings');
reelsPlayer.setPlaying(true);

const reel: Reel = {
  docId: 'fastread-ad',
  reelId: 'fastread-ad-reel',
  index: 0,
  title: 'FastRead Ad Demo',
  text: adText,
  backgroundId: 'rings',
  backgroundModule: 'vanta.rings',
  backgroundLabel: 'Rings',
  backgroundDescription: 'Calm circular background',
  backgroundMoodTags: ['calm', 'focus'],
  backgroundIntensity: 2,
  backgroundMotion: 'slow circular motion',
  backgroundPalette: 'dark',
  backgroundNotes: 'Instagram ad background',
  wordCount: frames.length,
  estDurationSec: DURATION,
  createdAt: new Date().toISOString(),
  version: 1
};

reelsPlayer.addReel(reel);
reelsPlayer.scrollToReel(reel.reelId);
reelsPlayer.setFrame(frames[0] ?? null);
reelsPlayer.setProgress(0, frames.length);
reelsPlayer.setGroupProgress(0);
reelsPlayer.setWpm(150);

type AdWindow = Window & {
  __fastReadAdReady?: boolean;
  __fastReadAdSetTime?: (time: number) => void;
};

(window as AdWindow).__fastReadAdSetTime = (time: number) => {
  if (time < INTRO_DURATION) {
    document.body.classList.add('intro-active');
    introTextWrapper.style.display = 'flex';
    introTextEl.textContent = getIntroPhrase(time);
    introTextEl.classList.add('intro-text--visible');
    introTextEl.style.opacity = String(getIntroOpacity(time));
    introTextWrapper.classList.toggle('implode-active', time > INTRO_DURATION - 0.38);
    return;
  }

  document.body.classList.remove('intro-active');
  introTextWrapper.style.display = 'none';

  const wordIndex = getWordIndex(time);
  const frame = frames[wordIndex] ?? frames[frames.length - 1] ?? null;
  const timelineItem = timeline[wordIndex] ?? timeline[timeline.length - 1];
  const progress = frames.length > 1 ? wordIndex / (frames.length - 1) : 0;

  reelsPlayer.setFrame(frame);
  reelsPlayer.setProgress(wordIndex, frames.length);
  reelsPlayer.setGroupProgress(progress * 100);
  reelsPlayer.setWpm(timelineItem?.wpm ?? 250);
  reelsPlayer.setPlaying(true);
};

setTimeout(() => {
  (window as AdWindow).__fastReadAdReady = true;
}, 900);

function buildTimeline(words: Array<{ text: string; wpm: number }>, start: number): Array<{ start: number; end: number; wpm: number }> {
  const items: Array<{ start: number; end: number; wpm: number }> = [];
  let cursor = start;
  for (const word of words) {
    const seconds = 60 / word.wpm;
    items.push({ start: cursor, end: cursor + seconds, wpm: word.wpm });
    cursor += seconds;
  }
  return items;
}

function getWordIndex(time: number): number {
  if (time < READ_START) return 0;
  const index = timeline.findIndex((item) => time >= item.start && time < item.end);
  if (index >= 0) return index;
  return frames.length - 1;
}

function getIntroPhrase(time: number): string {
  const phrases = ['Get ready', 'to discover', 'your true', 'reading speed', 'FastRead'];
  return phrases[Math.min(phrases.length - 1, Math.floor(time / 0.42))];
}

function getIntroOpacity(time: number): number {
  const local = (time % 0.42) / 0.42;
  return Math.max(0.2, Math.sin(local * Math.PI));
}
