import bgm0 from '../sounds/bgm/Lunar-Defense0.mp3';
import bgm1 from '../sounds/bgm/Lunar-Defense1.mp3';
import laserSfx from '../sounds/sfx/laser.mp3';
import sniperSfx from '../sounds/sfx/sniper.mp3';
import killedSfx from '../sounds/sfx/killed.mp3';

const bgmTracks = [bgm0, bgm1];

const sfxMap = {
  laser: laserSfx,
  sniper: sniperSfx,
  killed: killedSfx,
};

let bgmAudio = null;
let bgmVolume = 0.4;
let sfxVolume = 0.5;

export function setBGMVolume(v) {
  bgmVolume = v;
  if (bgmAudio) bgmAudio.volume = v;
}

export function setSFXVolume(v) {
  sfxVolume = v;
}

export function playBGM() {
  stopBGM();
  const src = bgmTracks[Math.floor(Math.random() * bgmTracks.length)];
  bgmAudio = new Audio(src);
  bgmAudio.loop = true;
  bgmAudio.volume = bgmVolume;
  bgmAudio.play().catch(() => {});
}

export function stopBGM() {
  if (bgmAudio) {
    bgmAudio.pause();
    bgmAudio.currentTime = 0;
    bgmAudio = null;
  }
}

export function playSfx(name) {
  const src = sfxMap[name];
  if (!src) return;
  const audio = new Audio(src);
  audio.volume = sfxVolume;
  audio.play().catch(() => {});
}
