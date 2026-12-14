export const chapters = [
  'A Knock in the Stone',
  'The Empty Foundry',
  'A Fire That Remembers',
  'The Missing Line',
  'Seven Steps Home',
  'The Last Breath',
]
export const lines = {
  1: [
    [
      'Galena',
      'I can’t feel my hands. I can hear the roots through the stone.',
    ],
    ['Galena', 'Agathe? Two knocks if you can hear me. Like we practised.'],
  ],
  join: [
    ['Agathe', 'Two bright taps. A folded map drops at Galena’s feet.'],
    [
      'Galena',
      'That’s Dad’s handwriting. He drew the islands apart. How could he know where they’d fall?',
    ],
  ],
  first: [
    [
      'Galena',
      'The switch left a trace in my hands. I wonder what the others remember.',
    ],
  ],
  bell: [
    [
      'Galena',
      'I rang that bell every night. Dad would come up from the furnace with soot in his eyebrows.',
    ],
    ['Agathe', 'The bell rings again. Its echo cuts off halfway.'],
  ],
  2: [
    [
      'Galena',
      'The foundry lift is still running. Dad used to leave it down for the night shift.',
    ],
    [
      'The map',
      'Ride the piston up. Cross on the stone ferry. Ring the bell on the far bank.',
    ],
  ],
  ferry: [
    [
      'Agathe',
      'Two knocks from the carriage. Two more from somewhere far below.',
    ],
  ],
  3: [
    [
      'Galena',
      'The smith is still at his post. Look at his legs. The black glass goes right through him.',
    ],
  ],
  fire: [
    [
      'The smith',
      'Your father asked the tower for one more minute. The old man gave it to him.',
    ],
    [
      'Galena',
      'The day the sky broke. They stopped the fire before it reached us.',
    ],
    ['The smith', 'They stopped everything. Even the people running from it.'],
  ],
  4: [
    ['Galena', 'A page from Dad’s notebook. Someone tore out the last line.'],
  ],
  scroll: [
    [
      'The notebook',
      'Stone holds a moment. Fire gives it motion. Air carries it away.',
    ],
    [
      'Galena',
      'An impression in the paper. Two lamps, one on either side of the archway. Let’s give them a flame.',
    ],
  ],
  wick: [['Father', 'A little lower, Galena. You’ll singe your eyebrows.']],
  light: [
    [
      'Galena',
      'The heat brought up the ink on the back. Seven steps. He drew our stairs at home.',
    ],
    [
      'Father',
      'When the old man asks you for a minute, make him promise to give it back.',
    ],
  ],
  5: [
    [
      'Galena',
      'The old training board. We used to race up the stairs before Dad moved the pieces again.',
    ],
    [
      'Agathe',
      'A low chime. Seven stones answer, each a note higher than the last.',
    ],
  ],
  stairs: [
    [
      'Galena',
      'That tune. He’d whistle it when he came home. I thought I’d forgotten.',
    ],
  ],
  6: [
    [
      'The keeper',
      'If I let the wind go, the last minute ends. Your father is still alive inside it.',
    ],
    ['Galena', 'All these years I thought you wanted the tower for yourself.'],
  ],
  air: [
    ['Father', 'Two knocks, little spark. You always came looking for me.'],
    ['Galena', 'I know what the last line says now.'],
    ['Galena', 'Love someone enough to let the next minute come.'],
    [
      'Agathe',
      'Two taps. For the first time, the wind carries them past the tower.',
    ],
  ],
}
export const wardens = {
  3: 'Ferrum · The Bound Smith',
  6: 'Zephyr · Keeper of the Minute',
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
