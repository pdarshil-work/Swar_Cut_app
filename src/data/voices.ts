import type { VoicePersona } from '../types';

export const INDIAN_LANGUAGE_OPTIONS = [
  { code: 'hi-IN', label: 'Hinglish / Hindi (hi-IN)' },
  { code: 'en-IN', label: 'Indian English (en-IN)' },
  { code: 'ta-IN', label: 'Tamil (ta-IN)' },
  { code: 'te-IN', label: 'Telugu (te-IN)' },
  { code: 'mr-IN', label: 'Marathi (mr-IN)' },
  { code: 'gu-IN', label: 'Gujarati (gu-IN)' },
  { code: 'bn-IN', label: 'Bengali (bn-IN)' },
  { code: 'kn-IN', label: 'Kannada (kn-IN)' },
  { code: 'ml-IN', label: 'Malayalam (ml-IN)' },
  { code: 'pa-IN', label: 'Punjabi (pa-IN)' },
] as const;

export const VOICE_PERSONAS: VoicePersona[] = [
  {
    id: 'siddharth',
    name: 'Siddharth',
    role: 'Natural Hinglish Founder',
    region: 'Bengaluru · Conversational Indian',
    languageCode: 'hi-IN',
    languageLabel: 'Hinglish',
    baseVoice: 'Puck',
    gender: 'Male',
    stylePrompt:
      'Authentic real human Indian startup founder speaking natural conversational Hinglish into a close warm studio mic. Not robotic, not a news anchor. Relaxed smiling tone, tiny natural pauses, everyday warmth, clear Indian pronunciation of English technical terms like CAD, CNC, 3D printing, PDF, and dashboard.',
    sampleLine:
      'Prototype Kart — <breath> custom parts banwana ab bilkul aasan hai. Aapke paas CAD file hai, ya sirf ek idea?',
    bestFor: 'Product demos, Prototype Kart walkthroughs & reels',
  },
  {
    id: 'aarav',
    name: 'Aarav',
    role: 'Warm Documentary Narrator',
    region: 'Mumbai · Neutral Indian English',
    languageCode: 'en-IN',
    languageLabel: 'Indian English',
    baseVoice: 'Charon',
    gender: 'Male',
    stylePrompt:
      'Real human Indian male narrator from Mumbai with natural warm baritone, speaking directly like a trusted friend in a quiet podcast room. Unhurried pacing, natural pitch variation, never monotone or stiff.',
    sampleLine:
      'Design se delivery tak... <breath> Prototype Kart connects hardware teams with verified Indian workshops.',
    bestFor: 'Brand films, explainers & B2B walkthroughs',
  },
  {
    id: 'diya',
    name: 'Diya',
    role: 'Clear Product Host',
    region: 'Bengaluru · Crisp Indian English',
    languageCode: 'en-IN',
    languageLabel: 'Indian English',
    baseVoice: 'Kore',
    gender: 'Female',
    stylePrompt:
      'Warm, genuinely human Indian female product designer from Bengaluru. Friendly smiling delivery, natural conversational cadence with gentle emphasis on key words, never robotic or overly scripted.',
    sampleLine:
      'Here is how you can go from a CAD file to real quotes <breath> from verified workshops in just minutes.',
    bestFor: 'SaaS walkthroughs, tutorials & customer guides',
  },
  {
    id: 'kabir',
    name: 'Kabir',
    role: 'Upbeat Hinglish Creator',
    region: 'Delhi · Urban Hinglish / English',
    languageCode: 'hi-IN',
    languageLabel: 'Hinglish',
    baseVoice: 'Puck',
    gender: 'Male',
    stylePrompt:
      'Relatable young Indian male creator from Delhi speaking casual energetic Hinglish to camera. Authentic human rhythm, natural micro-pauses, enthusiastic yet grounded, never shouty or artificial.',
    sampleLine:
      'Aapki workshop ke liye naya kaam... <breath> ab seedha Prototype Kart par! Bas ek simple form bhariye.',
    bestFor: 'Instagram Reels, Shorts & workshop outreach',
  },
  {
    id: 'meera',
    name: 'Meera',
    role: 'Calm Storyteller',
    region: 'Chennai · Warm South Indian English',
    languageCode: 'en-IN',
    languageLabel: 'Indian English',
    baseVoice: 'Zephyr',
    gender: 'Female',
    stylePrompt:
      'Gentle authentic South Indian female storyteller speaking calmly into a warm studio microphone. Organic breathing rhythm, grounded empathy, smooth human inflection without any synthetic flatness.',
    sampleLine:
      'Every part starts as an idea... <breath> and with the right manufacturing partner, it comes to life.',
    bestFor: 'Cultural stories, partner trust films & onboarding',
  },
  {
    id: 'ananya',
    name: 'Ananya',
    role: 'Friendly Hindi Host',
    region: 'Jaipur · Conversational Hindi',
    languageCode: 'hi-IN',
    languageLabel: 'Hindi',
    baseVoice: 'Kore',
    gender: 'Female',
    stylePrompt:
      'Real friendly young Indian woman speaking natural warm conversational Hinglish and Hindi. Smiling approachable voice, clear diction, soft natural breathing pauses between clauses, studio podcast feel.',
    sampleLine:
      'Ek quotation select kijiye — <breath> manufacturer confirm karega, aur PDF seedha aapko mil jayegi.',
    bestFor: 'Customer demos, education & regional ads',
  },
];

export const DEFAULT_SAMPLE_SRT = `1
00:00:00,200 --> 00:00:03,250
Prototype Kart: custom parts banwana ab aasan.

2
00:00:03,600 --> 00:00:09,050
Aapke paas CAD file hai, ya sirf ek idea? Dono se shuru kar sakte hain.

3
00:00:09,400 --> 00:00:14,850
Apna process chuniye. 3D printing aur CNC machining abhi live hain.`;
