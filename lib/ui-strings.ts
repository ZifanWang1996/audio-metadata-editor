// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.
//
// The site's to write and extend: the starter ships it empty.

/** Every string the site's code uses, in the primary language. */
const primary = {
  chooseYear: 'Choose yearly Organizer', chooseMonth: 'Choose monthly Organizer',
  savedOperations:'Saved field operations', ruleName:'Preset name', ruleHint:'Save a checked edit first to reuse its album, artist or title operations.', saveRule:'Save field operations', loadRules:'Load my saved rules', chooseRule:'Choose a saved rule', applyRule:'Apply to selected tracks', deleteRule:'Delete selected rule', ruleDeleted:'Rule deleted.', ruleSaved:'Rule saved to your account.', noRules:'You have no saved rules yet.', presetPreview:'Preset preview — review the changes before saving copies.', requiredFields:'Required fields', requiredField:'Required field', checkBatch:'Check selected tracks', fieldPresent:'Required field present', missingReport:'Missing fields by track', organizerPlans:'Organizer plans', authorizing:'Checking Organizer access…', organizerUnavailable: 'Saved rules and missing-tag checks are not available on the free plan.', retryOrganizerAccess: 'Retry Organizer access check', organizerTimeout: "The request timed out. Please try again.", ruleAuth:'This feature requires Organizer access. You can still edit and download free copies without an account.', needOrganizer:'This action needs an active Organizer subscription.', ruleLimit:'All ten preset slots are in use. Delete a rule before saving another.', batchLimit:'This allowance is used up until your next subscription month.', invalidRule:'Use a name up to 80 characters and field values up to 256 characters.', slowDown:'Too many requests. Try again in a minute.', ruleFailure:'The request could not be confirmed. Check your connection and try again.',
  tryExample: 'Try an example edit (3.7 MB)', loadingExample: 'Loading example…', exampleError: 'The example did not load. Try again or choose an MP3.', exampleAlbum: 'Water Garden Sessions',
  exampleCredits: 'Example recording and artwork credits', exampleSong: 'Come Up For Air', exampleArtist: 'by SackJo22 featuring Alex, Anchor Mejans, Snowflake and Magic Moon, licensed under', exampleLicence: 'CC BY 3.0', exampleEncoding: 'Re-encoded at 128 kbps for this example.', examplePhoto: 'Nymphaea sp (flowers) 01', examplePhotoCredit: 'by Kryesmin (Wikimedia Commons, CC0). Resized for the example cover.', 
  billingInterval: 'Billing interval', monthly: 'Monthly', yearly: 'Yearly', recommendedPlan: 'Recommended', pageUpdated: "Updated November 28, 2026", comingSoon: 'Coming soon',
  perMonth: 'per month', firstMonth: 'first month for eligible new customers',
  monthlyCharge: 'Then {price}/month, billed monthly until canceled.',
  annualCharge: 'Billed {price} yearly until canceled. Save {savings}% compared with regular monthly billing.',

  contactEmail: "Email for replies",
  contactMessage: "Message",
  contactSubmit: "Send message",
  contactSending: "Sending your message…",
  contactSent: "Your message was sent.",
  contactFailed: "Your message wasn’t sent. Please try again.",
  skip: 'Skip to content', nav: 'Main navigation', footerNav: 'Footer navigation', signIn: 'Sign in',
  drop: 'Drop your MP3s here', choose: 'Choose MP3s', replace: 'Choose replacement MP3',
  waiting: 'Choose MP3s to start', needsEdit: 'Make a tag change to save', save: 'Save tagged copies',
  reading: 'Reading files', writing: 'Writing tagged copies', verifying: 'Checking the tagged copy', cancel: 'Cancel remaining files',
  tagsReady: 'Tags ready', trackPreview: 'Track preview', moreFields: 'More fields and artwork',
  title: 'Title', artist: 'Artist', album: 'Album', track: 'Track number', cover: 'Cover artwork',
  remove: 'Remove', kept: 'Kept', missing: 'Missing', removed: 'Removed', untagged: 'No recognized tags', otherKept: 'Other tag frames and audio are kept.',
  setCover: 'Replace with selected artwork', removeCover: 'Remove front cover', artworkAlt: 'Embedded cover artwork', artworkPresent: 'Embedded artwork',
  undo: 'Undo changes', pending: 'pending changes', complete: 'complete',
  verified: 'Read-back verified', checked: 'Edited tags, unedited frames and audio bytes matched.', download: 'Download checked copy',
  fileError: 'File could not be read', notMp3: 'This file does not contain MP3 audio. Choose a playable MP3 instead.',
  damaged: 'This MP3 may be damaged. Choose another copy of this track.',
  specialTag: 'These tag settings cannot be rewritten safely. You can still inspect the tags.',
  legacyEdits: 'Changing a field also clears its old ID3v1 value in the copy. Other ID3v1 fields stay as they are.',
  legacyTag: 'This file contains legacy tags that cannot be rewritten safely.',
  unusualAudio: 'This MP3 has an unusual structure. You can inspect it but cannot save a checked copy.',
  verifyFailed: 'A checked copy could not be made. Your original has not changed.',
  invalidChange: 'Enter a valid tag value. Use a track number such as 2 or 2/12.',
  coverInvalid: 'Choose a valid JPEG or PNG image.', coverTooLarge: 'Choose cover artwork under 16 MB.',
  workerUnavailable: 'This browser could not start the local editor. Reload and try again.', cancelled: 'Cancelled',
  play: 'Play', pause: 'Pause', seek: 'Seek', faq: 'Frequently asked questions',
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
