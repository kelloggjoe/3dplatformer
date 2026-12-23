import type { Line } from './antlers';

/** Alex Heffer: a cow, by the front gate of every hub, who knows where everything is and will not simply say so. */
export const HEFFER = 'Alex Heffer';

/** First words in each hub. */
export const HELLO: Line[][] = [
  [{ mood: 'look', text: 'Mm. A hat with legs. Alex Heffer. I\'m a cow.' }, { mood: 'muse', text: 'I know where every golden hat is. I\'ll tell you, too. Just not so you\'d understand it.' }],
  [{ mood: 'look', text: 'You made it to the sea. I walked. Don\'t ask me how.' }],
  [{ mood: 'look', text: 'Bright here at night. Nobody will let me graze. It\'s all carpet.' }],
];
/** One riddle for each hat. */
export const RIDDLES: Record<string, string> = {
  tower: 'The thirsty climb up to drink. The clever climb up and look down.',
  closing: 'A door is waiting for you at the bottom. It won\'t wait for feet. Tumbleweeds, though, it likes.',
  wheel: 'Out west there\'s a flower with four petals. Hold on to one until it forgets which way is up.',
  fly: 'I swat them with my tail. You could use them as stairs. Don\'t let your boots remember the ground.',
  pound: 'Four stoves are lit and nobody is home. Come down on them like Santa, only angry, and don\'t dawdle.',
  well: 'I went to a well once. It was empty. Then I got on my knees, three times, and it wasn\'t.',
  stash: 'Somebody parks badly behind the shed in the yard. Lean over the edge and see what fell off.',
  spurs: 'There\'s a road off the roof that shoes can\'t walk. Come back when your heels sing.',
  herd: 'My cousins are down on the sand, wearing targets. I told them. I said, that\'s a target. Get above one and sit down hard. Then do the rest. Don\'t tell them I said.',
  boulder: 'A wall that won\'t open for you will open for something rounder. Be somewhere else when it knocks.',
  hare: 'Past the dry well lives a rabbit with a hat stand on its head. It\'s only fast until it\'s tired. Aren\'t we all.',
  dive: 'Someone built a road off the back of the hill, and it stops halfway. Three rings. One puddle.',
  quick: 'Across the yard there\'s a shed with a door in a hurry. Don\'t run at it. Be round at it.',
  swing: 'Off the corner of the yard a gold ring hangs over nothing. Legs won\'t do it. A rope likes a ring.',
  window: 'There\'s a shack with its eye boarded shut. Use your head. I mean that how it sounds.',
  derby: 'Over the hill and across the bridge there\'s a tumbleweed with a neckerchief. I raced it once. I\'m still walking home.',
  bones: 'A ship died in the corner of this canyon. Run along its back, and don\'t stop to pay respects.',
  lanes: 'One line becomes three. Between the lines hang three rings, and they like to be asked in order.',
  shutters: 'West, the walls are breathing. In, out. Set off just as the first one breathes out, and keep up.',
  rustler: 'Round and round goes a thief with your hat. Chasing works better if you lean.',
  water: 'Step on the floor of the glass room and the sea comes to see you. Be taller than it is.',
  spark: 'You\'ll light it yourself, at the north-west corner. Then you\'ll wish you were a faster person.',
  tank: 'Three drums stand in a row. I\'ve got four stomachs, so I know what empty sounds like.',
  updraft: 'There\'s a rail in the sky with no beginning. The wind knows the way to it. Dress for the wind.',
  skiffs: 'Every boat in the old basin has the same problem. Don\'t be on it when it notices.',
  express: 'Something round is waiting by a red button, up in the air to the north-east. It says you can\'t catch it. It says that to everybody.',
  care: 'Four good crates on the north quay, and one bad one. I\'d put my foot down.',
  bells: 'Four sisters stand round a stone. Thump the stone, and they sing. Sing it back.',
  crane: 'The boxes go up, and the boxes come down. Be one of the ones going up.',
  pane: 'Under the corner of the plaza somebody left a light on. They also left the door off. Use the window. It\'s closed. Use it anyway.',
  drain: 'There\'s a hole beneath us that clears its throat. Stand aside when it does. It\'s only polite.',
  flight: 'East, the street is breathing out. Borrow a breath, then another one, then another.',
  faithful: 'Out west there\'s a wheel, and the ground around it hiccups in order. Hiccups always come back.',
  drop: 'The tall tower swallowed a lot of nothing. Go in by its hat, and fall slowly. The floors are cross.',
  stars: 'Six stars over the ballroom. They don\'t trust anyone who has touched the ground.',
  tour: 'A storm is standing in the corner with its pockets full of money. It wants to dance. Let it lead.',
  under: 'There\'s a plank behind you that goes nowhere. Nowhere has a downstairs.',
  point: 'Three gold birds, all pointing. For once in his life he\'s telling the truth.',
  sevens: 'At the south end, three wheels are looking for the same number. Each has a button. Stamp when the number comes round.',
  felt: 'The hole in the road is polite. It changes colour every time you jump. Trust gold.',
  roller: 'There\'s a red carpet behind the ballroom that goes all the way round the west of town. Parts of it are missing. Nobody\'s told the carpet.',
  die: 'By the west wall there\'s a die that hates being sat on. Go on, sit on it.',
  jalopy: 'Down on the street there\'s a car that\'s been running since before I was born. Somebody ought to put it out of its misery.',
  eye: 'He had his own portrait done on the pavement. It\'s got something in its eye. Be heavy about it.',
  neon: 'A very tall man is waving at you. It would be rude not to take his hand.',
};
/** When there's nothing left to find. */
export const DONE: Line[] = [{ mood: 'nod', text: 'You\'ve found them all here. I\'ve nothing left to be mysterious about. I might just eat some grass.' }];
/** For the ones who've also not met somebody. */
export const JINGLE = 'Every hat, found. But sometimes, on a quiet day, I hear jingling. I don\'t ask.';
