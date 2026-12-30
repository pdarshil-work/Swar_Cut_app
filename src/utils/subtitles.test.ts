import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFitTempo,
  cuesToSrt,
  distributePlainTextToCues,
  formatDisplayTime,
  formatSrtTime,
  getActiveCue,
  parseSubtitleInput,
  parseTimestamp,
} from './subtitles';

test('parseTimestamp handles SRT, VTT, short MM:SS, and plain seconds', () => {
  assert.equal(parseTimestamp('00:01:02,500'), 62.5);
  assert.equal(parseTimestamp('00:00:04.250'), 4.25);
  assert.equal(parseTimestamp('01:15.5'), 75.5);
  assert.equal(parseTimestamp('12.4'), 12.4);
  assert.equal(parseTimestamp('invalid'), null);
});

test('formatSrtTime and formatDisplayTime render exact padded timecodes', () => {
  assert.equal(formatSrtTime(65.342), '00:01:05,342');
  assert.equal(formatSrtTime(0), '00:00:00,000');
  assert.equal(formatDisplayTime(65.342), '01:05.3');
});

test('parseSubtitleInput parses SRT blocks and strips HTML formatting tags', () => {
  const srt = `1
00:00:00,500 --> 00:00:03,200
<i>Namaste</i> everyone!

2
00:00:03,500 --> 00:00:07,000
Welcome to Bengaluru.`;

  const cues = parseSubtitleInput(srt);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].text, 'Namaste everyone!');
  assert.equal(cues[0].startTime, 0.5);
  assert.equal(cues[0].endTime, 3.2);
  assert.equal(cues[1].text, 'Welcome to Bengaluru.');
});

test('parseSubtitleInput handles WebVTT header and NOTE comments', () => {
  const vtt = `WEBVTT

NOTE intro comment

00:00:01.000 --> 00:00:04.000 align:start
Hello India.`;

  const cues = parseSubtitleInput(vtt);
  assert.equal(cues.length, 1);
  assert.equal(cues[0].text, 'Hello India.');
  assert.equal(cues[0].startTime, 1);
  assert.equal(cues[0].endTime, 4);
});

test('distributePlainTextToCues allocates longer lines proportionally more time', () => {
  const raw = 'Hi there.\nThis second sentence has many more words to narrate naturally across time.';
  const cues = distributePlainTextToCues(raw, 20);
  assert.equal(cues.length, 2);
  const dur1 = cues[0].endTime - cues[0].startTime;
  const dur2 = cues[1].endTime - cues[1].startTime;
  assert.ok(dur2 > dur1 * 3, `expected longer sentence (${dur2}) > 3x short sentence (${dur1})`);
  assert.ok(cues[1].endTime <= 20);
});

test('cuesToSrt round-trips cleanly through parseSubtitleInput', () => {
  const cues = distributePlainTextToCues('Line one.\nLine two with voiceover.', 12);
  const srt = cuesToSrt(cues);
  const reparsed = parseSubtitleInput(srt);
  assert.equal(reparsed.length, 2);
  assert.equal(reparsed[0].text, 'Line one.');
  assert.equal(reparsed[1].text, 'Line two with voiceover.');
});

test('getActiveCue and computeFitTempo behave accurately', () => {
  const cues = parseSubtitleInput('1\n00:00:01,000 --> 00:00:03,000\nFirst cue.');
  assert.equal(getActiveCue(cues, 0.5), null);
  assert.equal(getActiveCue(cues, 2.0)?.text, 'First cue.');
  assert.equal(computeFitTempo(2.0, 2.0), 1);
  assert.equal(computeFitTempo(3.0, 2.5), 1.2);
  assert.equal(computeFitTempo(10.0, 2.0), 1.45);
});
