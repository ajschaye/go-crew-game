/**
 * Everything the game says aloud. Each phrase has a recorded clip in public/voice, made by scripts/voice.py. After a change
 * here, run that script again. The tests fail if a clip is missing.
 */

/** Said by the storyteller: words on buttons and signs. */
export const WORDS = [
  'Go Crew!', 'Who is playing?', 'New', 'Pick a picture', 'Pick one', 'Back',
  'dog', 'cat', 'dino', 'lion', 'star', 'rocket', 'helmet', 'rainbow',
  'Fire Truck', 'Airplane',
  'Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5', 'Level 6', 'Level 7', 'Level 8', 'Level 9', 'Level 10', 'Locked',
  'Go!', 'Stop', 'Stopped', 'Home', 'Next', 'Try again', 'Crash!', 'Get ready!', 'You did it!', 'Good job!',
  'Get the water!', 'Get the fuel!', 'You got it all!', 'Miss the cars.', 'Miss the planes.',
  'Fire!', 'Car crash!', 'Rescue!', 'Airport', 'Control Firefighter', 'Control Crew',
  'Open the truck', 'Get the hose', 'Spray the fire', 'Help them out', 'Sit here', 'Get the tool', 'Open the door', 'First aid',
  'Get the air tank', 'Get in the bucket',
  'Start the ramp', 'Get the bags', 'Load the bags', 'Let the people on', 'Close the door',
  'Little kids', 'Get the balloons!', 'Yay!', 'Wow, a rainbow!', 'Wheee!', 'Beep beep!',
] as const;

/** Said by the people in the scenes. Every line shows in a bubble over the one who says it. */
export const LINES = {
  "Got it!": 'hero',
  "On my way!": 'hero',
  "Come on, partner! Open the truck.": 'partner',
  "Somebody needs our help. Open the truck.": 'partner',
  "Someone is stuck up there! First, we put out the fire. Open the truck.": 'partner',
  "Grab the hose! I'll turn on the water.": 'partner',
  "Water is on! Spray the fire!": 'partner',
  "Great work, partner! The fire is out.": 'partner',
  "Get the big cutters. I'll put out the cones.": 'partner',
  "The door is stuck. Cut it open!": 'partner',
  "Bring them to the truck. I'll get the first aid bag.": 'partner',
  "Nice and gentle. Put on a bandage.": 'partner',
  "The fire is out, but it's still smoky up there. Put on your air tank.": 'partner',
  "Get in the bucket. I'll work the ladder!": 'partner',
  "Going up! Hold on tight.": 'partner',
  "Coming down, nice and slow.": 'partner',
  "Help! I can't get out!": 'man',
  "Thank you for saving me!": 'man',
  "Help! I'm stuck up here!": 'woman',
  "Thank you! You saved me!": 'woman',
  "Okay!": 'crew',
  "Everyone wants to get off. Open the door!": 'loader',
  "Now the bags. Start the ramp!": 'loader',
  "Here they come! Put them on the cart.": 'loader',
  "More bags are here! Put them on the ramp.": 'loader',
  "Time to get on. Let them up the stairs!": 'loader',
  "All done! Close the door.": 'loader',
  "Thank you, crew! Ready to fly.": 'pilot',
} as const;

export type Speaker = 'hero' | 'crew' | 'partner' | 'loader' | 'man' | 'woman' | 'pilot';
export type Word = (typeof WORDS)[number];
export type Line = keyof typeof LINES;
export type Phrase = Word | Line;
export const PHRASES: Phrase[] = [...WORDS, ...(Object.keys(LINES) as Line[])];

/** The recorded voice for each. The names are Kokoro's. */
export const VOICES: Record<Speaker | 'story', string> = {
  story: 'af_heart', hero: 'am_michael', crew: 'af_sarah', partner: 'af_bella', loader: 'am_puck', man: 'am_liam', woman: 'af_nova', pilot: 'bm_george',
};
export const voiceOf = (phrase: Phrase): string => VOICES[phrase in LINES ? LINES[phrase as Line] : 'story'];

export const clipName = (phrase: string): string => phrase.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
