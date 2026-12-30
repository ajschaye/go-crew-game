/**
 * Everything the game says aloud. Each phrase has a recorded clip in public/voice, made by scripts/voice.py. After a change
 * here, run that script again. The tests fail if a clip is missing.
 */
export const PHRASES = [
  'Go Crew!', 'Who is playing?', 'New', 'Pick a picture', 'Pick one', 'Back',
  'dog', 'cat', 'dino', 'lion', 'star', 'rocket', 'helmet', 'rainbow',
  'Fire Truck', 'Airplane',
  'Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5', 'Level 6', 'Level 7', 'Level 8', 'Level 9', 'Level 10', 'Locked',
  'Go!', 'Stop', 'Stopped', 'Home', 'Next', 'Try again', 'Crash!', 'You did it!', 'Good job!',
  'Get the water!', 'Get the fuel!', 'You got it all!', 'Miss the cars.', 'Miss the planes.',
  'Fire!', 'Put out the fire', 'Car crash!', 'Help the people', 'Airport', 'Let the people off',
] as const;
export type Phrase = (typeof PHRASES)[number];

export const clipName = (phrase: string): string => phrase.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
