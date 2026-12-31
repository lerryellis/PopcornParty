export type FeatureKey = 'sync' | 'voice' | 'chat' | 'ticket';

export interface Feature {
  key: FeatureKey;
  title: [string, string];
  side: 'left' | 'right';
  detail: string[];
}

export const FEATURES: Feature[] = [
  {
    key: 'sync',
    title: ['Synced', 'Playback'],
    side: 'left',
    detail: ['Drop any video file from your computer.', 'When you play, pause or seek,', 'everyone’s screen follows.'],
  },
  {
    key: 'voice',
    title: ['Live', 'Voice'],
    side: 'right',
    detail: ['Gasp, laugh and argue out loud.', 'Mics are live for the whole crew,', 'and anyone can shush their own.'],
  },
  {
    key: 'chat',
    title: ['Live', 'Chat'],
    side: 'left',
    detail: ['Messages appear over the film like captions,', 'then fade away. Open the log', 'to read back what you missed.'],
  },
  {
    key: 'ticket',
    title: ['Invite by', 'Ticket'],
    side: 'right',
    detail: ['Every room has its own Ticket link.', 'Send it to your crew. They pick a name', 'and take a seat. No sign-up.'],
  },
];

/** Home, one per feature, then the closing call to action. */
export const LAST = FEATURES.length + 1;
export const NAV_LABELS = ['Home', ...FEATURES.map((f) => f.title.join(' ')), 'Get started'];
