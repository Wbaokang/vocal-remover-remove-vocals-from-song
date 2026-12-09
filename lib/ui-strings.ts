// Every word the site's own code shows a visitor, in one place, keyed.
// Pages call uiStringsFor(language) and pass the result to client components
// as props, so a client component never imports lib/site-config.
import { siteConfig } from "./site-config";

export type UiStrings = {
  // Chrome
  skipToContent: string;
  mainNavLabel: string;
  menu: string;
  brandShort: string;
  freeCredit: string;
  // Tool: inputs
  toolCardTitle: string;
  addSong: string;
  addMoreSongs: string;
  dropzoneHint: string;
  chooseFile: string;
  addSongFirst: string;
  removeSong: string;
  chooseSongsLabel: string;
  dropLine: string;
  dropHint: string;
  privacyLine: string;
  chosenFilesLabel: string;
  removeFile: string;
  remove: string;
  // Tool: primary action states
  removeVocals: string;
  removeVocalsNow: string;
  freeNow: string;
  working: string;
  stop: string;
  startOver: string;
  // Tool: progress stages
  loadingModel: string;
  readingAudio: string;
  separatingSong: string;
  songProgress: string;
  preparingDownload: string;
  elapsed: string;
  length: string;
  stemKaraoke: string;
  stemAcapella: string;
  anotherSong: string;
  play: string;
  pause: string;
  downloadKaraoke: string;
  downloadAcapella: string;
  seek: string;
  // Tool: result
  resultsLabel: string;
  karaokeStem: string;
  acapellaStem: string;
  karaokeHint: string;
  acapellaHint: string;
  playStem: string;
  pauseStem: string;
  seekStem: string;
  downloadStem: string;
  wavNote: string;
  // Tool: notes and errors
  toolNotes: string;
  tooLarge: string;
  tooLong: string;
  tooLargeNotice: string;
  tooLongNotice: string;
  limitProLine: string;
  seeProPlans: string;
  decodeFailed: string;
  modelLoadFailed: string;
  separationFailed: string;
  // Pricing
  comingSoon: string;
  startFree: string;
  recommended: string;
  paidPlansNote: string;
  // Contact form
  contactNameLabel: string;
  contactEmailLabel: string;
  contactMessageLabel: string;
  contactSubmit: string;
  contactSending: string;
  contactStored: string;
  contactFailed: string;
  contactMissingFields: string;
};

const en: UiStrings = {
  skipToContent: "Skip to content",
  mainNavLabel: "Main",
  menu: "Menu",
  brandShort: "Vocal Remover",
  freeCredit: "Made with ShipSite",

  toolCardTitle: "The vocal remover",
  addSong: "Add a song",
  addMoreSongs: "Add more songs",
  dropzoneHint: "MP3, WAV, M4A, OGG or FLAC\nUp to 10 minutes or 100 MB",
  chooseFile: "Choose a song",
  addSongFirst: "Add a song first",
  removeSong: "Remove {name}",
  chooseSongsLabel: "Choose the songs to take the vocals from",
  dropLine: "Drag a song here, or",
  dropHint: "MP3, WAV, M4A, OGG or FLAC · up to 10 minutes or 100 MB",
  privacyLine: "Your files never leave this browser.",
  chosenFilesLabel: "Chosen songs",
  removeFile: "Remove {name}",
  remove: "Remove",

  removeVocals: "Remove vocals",
  removeVocalsNow: "Remove the vocals",
  freeNow: "Free — no sign-up, runs in your browser",
  working: "Separating…",
  stop: "Stop",
  startOver: "Start over",

  loadingModel: "Downloading the separation model — {mb} of about 172 MB. This happens once; your browser keeps it for next time.",
  readingAudio: "Reading your song…",
  separatingSong: "Separating vocals — part {done} of {total}",
  songProgress: "Song {index} of {count}",
  preparingDownload: "Preparing your downloads…",
  elapsed: "{time} so far",
  length: "{time}",
  stemKaraoke: "Karaoke",
  stemAcapella: "Acapella",
  anotherSong: "Do another song",
  play: "Play",
  pause: "Pause",
  downloadKaraoke: "Download karaoke",
  downloadAcapella: "Download acapella",
  seek: "Seek in {stem}",

  resultsLabel: "Your stems",
  karaokeStem: "Karaoke",
  acapellaStem: "Acapella",
  karaokeHint: "The instrumental, no vocals",
  acapellaHint: "The vocal line on its own",
  playStem: "Play {stem}",
  pauseStem: "Pause {stem}",
  seekStem: "Seek in {stem}",
  downloadStem: "Download {stem}",
  wavNote: "WAV",

  toolNotes: "Free, no sign-up, no monthly cap.",
  tooLarge: "This file is over 100 MB. Trim the song or export a smaller copy and try again.",
  tooLong: "is over 10 minutes. Trim it to the part you need and try again.",
  tooLargeNotice: "{name} is over the free plan's 100 MB file limit.",
  tooLongNotice: "{name} is over the free plan's 10-minute song limit.",
  limitProLine: "Pro handles longer songs and bigger files — up to 20 minutes and 500 MB per song.",
  seeProPlans: "See Pro plans",
  decodeFailed: "This file could not be read as audio. Try an MP3, WAV, M4A, OGG or FLAC copy.",
  modelLoadFailed: "The separation model could not be loaded. Check your connection and press the button to try again.",
  separationFailed: "Separation stopped before it finished. Press the button to try again.",

  comingSoon: "Coming soon",
  startFree: "Start free",
  recommended: "Recommended",
  paidPlansNote: "Paid plans are not on sale yet — everything on this site works free today.",

  contactNameLabel: "Name (optional)",
  contactEmailLabel: "Email",
  contactMessageLabel: "Message",
  contactSubmit: "Send message",
  contactSending: "Sending…",
  contactStored: "Thanks — your message has been received. We reply within a few days.",
  contactFailed: "Your message could not be sent just now. Please try again in a moment.",
  contactMissingFields: "Please fill in your email and message.",
};

const STRINGS: Record<string, UiStrings> = { en };

/** The site's words for one language, English for any language without its own. */
export function uiStringsFor(language: string = siteConfig.language): UiStrings {
  return STRINGS[language] ?? en;
}

/** Fill {name} slots in a string: fill("Remove {name}", { name: "x" }). */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, key) => String(values[key] ?? slot));
}

/** Seconds as m:ss, the one duration format on the site. */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Bytes as whole megabytes, the one size format on the site. */
export function formatMegabytes(bytes: number): number {
  return Math.round(bytes / (1024 * 1024));
}

export function formatNumber(value: number, language: string = siteConfig.language): string {
  return new Intl.NumberFormat(language).format(value);
}

export function formatPrice(amount: string, currency: string, language: string = siteConfig.language): string {
  const value = Number(amount);
  if (!Number.isFinite(value)) return amount;
  return new Intl.NumberFormat(language, { style: "currency", currency }).format(value);
}
