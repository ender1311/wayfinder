export const TEMPLATES = [
  {
    id: 'guided-scripture',
    label: 'Guided Scripture',
    template: 'https://www.bible.com/stories/{STORY_ID}',
    description: 'Daily guided scripture stories',
  },
  {
    id: 'bible-reading',
    label: 'Bible Reading',
    template: 'https://www.bible.com/bible/{version_id}/{USFM}',
    description: 'Specific Bible verses or passages',
  },
  {
    id: 'audio-bible',
    label: 'Audio Bible',
    template: 'https://www.bible.com/bible/{version_id}/{USFM}?audio=true',
    description: 'Bible chapter with audio playback',
  },
  {
    id: 'reading-plans',
    label: 'Reading Plans',
    template: 'https://www.bible.com/reading-plans/{PLAN_ID}',
    description: 'Bible reading plans',
  },
  {
    id: 'prayer',
    label: 'Prayer',
    template: 'https://www.bible.com/prayer',
    description: 'Prayer page',
  },
  {
    id: 'verse-of-the-day',
    label: 'Verse of the Day',
    template: 'https://www.bible.com/verse-of-the-day',
    description: 'Daily verse page',
  },
  {
    id: 'give',
    label: 'Give',
    template: 'https://www.bible.com/give',
    description: 'Donations and giving page',
  },
  {
    id: 'partner-page',
    label: 'Partner Page',
    template: '__PARTNER_PAGE__',
    description: 'Organization partner page',
  },
  {
    id: 'partner-guides',
    label: 'Partner Guides',
    template: '__PARTNER_GUIDES__',
    description: 'Partner-specific content',
  },
] as const;

export const PARTNER_PAGE_BASE_URL = 'https://www.bible.com/organizations';

export const PARTNER_PAGES = [
  { label: 'Museum of the Bible', partnerId: '8ca25bec-c99d-43cb-96a4-13dc82ab525e' },
  { label: 'Church of the Highlands', partnerId: '5923a1f7-cf0a-4832-9bcc-b88aca5c514a' },
  { label: 'Gateway Church', partnerId: 'b70c5af0-0b4c-41c5-82e2-defff55746d7' },
] as const;

// partnerId is the stable key for catalog lookups: home.partnerPages.<partnerId>.label

export const PARTNER_GUIDES = [
  { id: 'kids-bible-experience', label: 'Kids Bible Experience', template: 'https://www.bible.com/stories?cohort=kids', description: 'KBE Partner Guide' },
  { id: '247-prayer', label: '24/7 Prayer', template: 'https://www.bible.com/stories?organization_id=03d5e2c6-9671-4501-8ac1-809c56377c30', description: 'Partner Guide' },
  { id: 'bible-project', label: 'Bible Project', template: 'https://www.bible.com/stories?organization_id=6a4552c4-96eb-4df9-aa89-b2cae8db310d', description: 'Partner Guide' },
  { id: 'reclaim-today', label: 'Reclaim Today', template: 'https://www.bible.com/stories?organization_id=1d0112da-037b-4eff-a806-0c6a9779dc4f', description: 'Partner Guide' },
  { id: 'passion-movement', label: 'Passion Movement', template: 'https://www.bible.com/stories?organization_id=6295b8ae-3455-48b5-b529-a39e8ca3acbe', description: 'Partner Guide' },
  { id: 'jesus-net', label: 'Jesus.net', template: 'https://www.bible.com/stories?organization_id=326a5a66-38ed-4de5-8ff1-5cb05bc30b66', description: 'Partner Guide' },
  { id: 'global-catholic-voices', label: 'Global Catholic Voices', template: 'https://www.bible.com/stories?organization_id=16ed559f-ad0f-4153-aa40-3a7f65b68784', description: 'Partner Guide' },
] as const;

export const BIBLE_READING_TEMPLATE = 'https://www.bible.com/bible/{version_id}/{USFM}';
export const AUDIO_BIBLE_TEMPLATE = 'https://www.bible.com/bible/{version_id}/{USFM}?audio=true';

export const BOOKS = [
  { code: 'GEN', name: 'Genesis' }, { code: 'EXO', name: 'Exodus' }, { code: 'LEV', name: 'Leviticus' },
  { code: 'NUM', name: 'Numbers' }, { code: 'DEU', name: 'Deuteronomy' }, { code: 'JOS', name: 'Joshua' },
  { code: 'JDG', name: 'Judges' }, { code: 'RUT', name: 'Ruth' }, { code: '1SA', name: '1 Samuel' },
  { code: '2SA', name: '2 Samuel' }, { code: '1KI', name: '1 Kings' }, { code: '2KI', name: '2 Kings' },
  { code: '1CH', name: '1 Chronicles' }, { code: '2CH', name: '2 Chronicles' }, { code: 'EZR', name: 'Ezra' },
  { code: 'NEH', name: 'Nehemiah' }, { code: 'EST', name: 'Esther' }, { code: 'JOB', name: 'Job' },
  { code: 'PSA', name: 'Psalms' }, { code: 'PRO', name: 'Proverbs' }, { code: 'ECC', name: 'Ecclesiastes' },
  { code: 'SNG', name: 'Song of Songs' }, { code: 'ISA', name: 'Isaiah' }, { code: 'JER', name: 'Jeremiah' },
  { code: 'LAM', name: 'Lamentations' }, { code: 'EZK', name: 'Ezekiel' }, { code: 'DAN', name: 'Daniel' },
  { code: 'HOS', name: 'Hosea' }, { code: 'JOL', name: 'Joel' }, { code: 'AMO', name: 'Amos' },
  { code: 'OBA', name: 'Obadiah' }, { code: 'JON', name: 'Jonah' }, { code: 'MIC', name: 'Micah' },
  { code: 'NAM', name: 'Nahum' }, { code: 'HAB', name: 'Habakkuk' }, { code: 'ZEP', name: 'Zephaniah' },
  { code: 'HAG', name: 'Haggai' }, { code: 'ZEC', name: 'Zechariah' }, { code: 'MAL', name: 'Malachi' },
  { code: 'MAT', name: 'Matthew' }, { code: 'MRK', name: 'Mark' }, { code: 'LUK', name: 'Luke' },
  { code: 'JHN', name: 'John' }, { code: 'ACT', name: 'Acts' }, { code: 'ROM', name: 'Romans' },
  { code: '1CO', name: '1 Corinthians' }, { code: '2CO', name: '2 Corinthians' }, { code: 'GAL', name: 'Galatians' },
  { code: 'EPH', name: 'Ephesians' }, { code: 'PHP', name: 'Philippians' }, { code: 'COL', name: 'Colossians' },
  { code: '1TH', name: '1 Thessalonians' }, { code: '2TH', name: '2 Thessalonians' }, { code: '1TI', name: '1 Timothy' },
  { code: '2TI', name: '2 Timothy' }, { code: 'TIT', name: 'Titus' }, { code: 'PHM', name: 'Philemon' },
  { code: 'HEB', name: 'Hebrews' }, { code: 'JAS', name: 'James' }, { code: '1PE', name: '1 Peter' },
  { code: '2PE', name: '2 Peter' }, { code: '1JN', name: '1 John' }, { code: '2JN', name: '2 John' },
  { code: '3JN', name: '3 John' }, { code: 'JUD', name: 'Jude' }, { code: 'REV', name: 'Revelation' },
] as const;
