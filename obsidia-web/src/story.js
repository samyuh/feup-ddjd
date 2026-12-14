export const chapters = [
  'A Knock in the Stone',
  'The Empty Foundry',
  'A Fire That Remembers',
  'The Missing Line',
  'Seven Steps Home',
  'The Last Breath',
  'The Bell Above the Clouds',
]
export const lines = {
  1: [
    ['Galena', 'Dad? The kitchen floor’s gone.'],
    ['Galena', 'Agathe, are you in there? Two knocks if you can hear me.'],
  ],
  join: [
    [
      'Agathe',
      'Tap. Tap. A folded scrap of paper slips out of the seam in her shell.',
    ],
    [
      'Galena',
      'Dad drew this on the back of our shopping list. Six islands. Yesterday you could walk to the foundry.',
    ],
  ],
  first: [
    [
      'Galena',
      'My hands changed color. There’s a switch like this under Dad’s workbench.',
    ],
    [
      'Agathe',
      'She presses her shell to the stone. Somewhere inside, a tiny bell rings.',
    ],
  ],
  2: [
    [
      'Galena',
      'See that wet footprint on the lift? Dad always washed one boot before he remembered to take them off.',
    ],
    [
      'The map',
      'Ride the piston. Take the ferry. Ring the shift bell on the far bank.',
    ],
  ],
  ferry: [
    [
      'Agathe',
      'Two taps on the rail. From underneath the carriage, two taps answer.',
    ],
    ['Galena', 'That’s our signal. How did he get down there?'],
  ],
  bell: [
    [
      'Galena',
      'I used to ring this to call him home for supper. He’d always say “one more minute.”',
    ],
    [
      'The shift bell',
      'The hammer strikes. The sound breaks off halfway through the note.',
    ],
  ],
  3: [
    [
      'Ferrum',
      'Get back on the ferry, girl. I can feel the hammer lifting again.',
    ],
    ['Galena', 'Ferrum, open your claws. Let me get that glass out.'],
  ],
  fire: [
    [
      'Ferrum',
      'I was closing the furnace when the floor split. Your dad was on the other side.',
    ],
    ['Father', 'Give me one minute, Zephyr. My little girl’s still upstairs.'],
    ['Ferrum', 'The keeper held the bell still. Your dad got you out.'],
    ['Galena', 'So why is the bell still quiet?'],
    ['Ferrum', 'Ask the little one. She was the last thing he sent across.'],
  ],
  4: [
    [
      'Galena',
      'His notebook. The last page smells of burnt sugar. He used to write secret messages in milk.',
    ],
  ],
  scroll: [
    [
      'The notebook',
      'Galena, if you’re reading this, you’ve already worked out the first bit.',
    ],
    [
      'Galena',
      'Two lamps in the arches. Agathe, a little fire in each. Let’s see what he hid.',
    ],
  ],
  wick: [['Father', 'A little lower, spark. You’ll singe your eyebrows.']],
  light: [
    [
      'The notebook',
      'I cut the town loose in six pieces. The furnace will fall away when the bell finishes ringing.',
    ],
    ['Galena', 'Here’s our house. Seven stairs up to the bell rope.'],
    [
      'The notebook',
      'I’m still holding the cut end. Don’t wait for me to let go.',
    ],
  ],
  5: [
    [
      'Galena',
      'He built this board so I could practise the stairs with my new legs. I hated it.',
    ],
    [
      'Agathe',
      'Seven notes rise from the stones. She whistles the last one badly.',
    ],
    ['Galena', 'You always did that so I’d finish the tune.'],
  ],
  stairs: [
    [
      'Galena',
      'I remember now. I was on the top step when he threw you to me.',
    ],
    [
      'Father',
      'Two knocks means I’m here. Even through a wall. Even in the dark.',
    ],
  ],
  6: [
    ['Zephyr', 'I gave my brother a minute. I’ve held it for eleven years.'],
    ['Galena', 'Uncle? I thought you went down with the furnace.'],
    ['Zephyr', 'If I finish that note, he will. Please go home, Gale.'],
  ],
  air: [
    ['Galena', 'You can put the rope down. I’ll take this end.'],
    ['Zephyr', 'I’ve forgotten what his voice sounds like.'],
    ['Agathe', 'A cough. A laugh. The scrape of a boot on the kitchen step.'],
    ['Father', 'You two still standing there? Supper’s getting cold.'],
    ['Zephyr', 'Oh. There you are.'],
  ],
  7: [
    [
      'Galena',
      'Six bells. One for each piece he cut free. What’s that ticking behind them?',
    ],
    [
      'The brass plate',
      'Every bell changes its own light and the one on either side. Give all six a voice.',
    ],
    ['Agathe', 'Two soft taps. Three lights flutter with each sound.'],
  ],
  awake: [
    ['The Pendulum', 'One more minute. One more minute.'],
    ['Galena', 'It’s still obeying him. Agathe, we have to break the clock.'],
  ],
  still: [
    [
      'Agathe',
      'Two taps come from inside the broken clock. For once, she waits for Galena to answer.',
    ],
  ],
  keep: [
    [
      'Galena',
      'I kept the little brass tongue. It knocks against the buckle on my satchel when I walk.',
    ],
    [
      'Zephyr',
      'I can tell it’s you halfway up the street. Just like your dad.',
    ],
  ],
  send: [
    [
      'Galena',
      'We hung the little brass tongue under the ferry. Now every crossing rings the last note.',
    ],
    [
      'Zephyr',
      'Some mornings I ride all the way out and back just to hear it.',
    ],
  ],
}
export const wardens = {
  3: 'Ferrum · The Bound Smith',
  6: 'Zephyr · Keeper of the Minute',
  7: 'The Pendulum · Last Order',
}
export function narrate(s, p, key) {
  if (!lines[key] || s.memories.includes(key)) return
  s.memories.push(key)
  p.lines.push(...lines[key])
}
export function voice(p, dt) {
  if (!p.lines.length) {
    p.speech -= dt
    if (p.speech <= 0) p.caption = null
    return
  }
  p.speech -= dt
  if (p.speech <= 0) {
    const [speaker, text] = p.lines.shift()
    p.caption = { speaker, text }
    p.speech = Math.max(3, 1.3 + text.length * 0.039)
  }
}
