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
    [
      'Galena',
      'Dad went to work at the foundry. Then the ground split under our house.',
    ],
    [
      'Galena',
      'Our whole town is floating in pieces. How am I going to find him?',
    ],
    ['Galena', 'Agathe! Remember our signal? Two knocks means “I’m here.”'],
    [
      'Agathe',
      'Two taps answer from beyond the crystal. A small stone sphere floats into view.',
    ],
  ],
  join: [
    [
      'Agathe',
      'The little stone sphere nudges Galena’s hand. A folded map slips from her shell.',
    ],
    [
      'Galena',
      'Dad drew a route to the foundry! Three floor switches open the portal.',
    ],
  ],
  first: [
    [
      'Galena',
      'These switches change my mineral, too. Dad used one to make his hands strong enough to bend iron.',
    ],
  ],
  2: [
    [
      'Galena',
      'The foundry ferry is empty. Everyone must have crossed to the forge.',
    ],
    [
      'Galena',
      'Dad’s map says to ride the lift, catch the ferry and ring the shift bell.',
    ],
  ],
  ferry: [
    ['Agathe', 'Two knocks echo from inside her shell.'],
    ['Galena', 'You can play back sounds you heard. Is that Dad knocking?'],
  ],
  bell: [
    [
      'Galena',
      'The bell stopped halfway through a note. Even the sparks above the forge are standing still.',
    ],
    ['Galena', 'Ferrum was on shift with Dad. Let’s ask him what happened.'],
  ],
  3: [
    ['Ferrum', 'Gale, stay back! The fire crystal is making me swing at you.'],
    [
      'Galena',
      'I need to stop his hammer. Then I can cleanse the crystal and free him.',
    ],
  ],
  fire: [
    [
      'Ferrum',
      'Thank you, Gale. Your dad and I were here when the furnace broke loose.',
    ],
    [
      'Ferrum',
      'It was dragging the town down. He ran to the emergency release.',
    ],
    ['Galena', 'Why has the bell stopped ringing?'],
    [
      'Ferrum',
      'Your uncle Zephyr stopped time to give your dad a minute to save us.',
    ],
    [
      'Ferrum',
      'Agathe woke you with that knock. Most people are still caught in the minute.',
    ],
    [
      'Ferrum',
      'Take my fire. Warm the hidden ink in your dad’s notebook across the portal.',
    ],
  ],
  4: [
    [
      'Galena',
      'Dad wrote the emergency plan in invisible ink. Ferrum said heat will bring it back.',
    ],
  ],
  scroll: [
    [
      'Galena',
      'Here’s his notebook. Agathe, light the two lanterns in the arches with Fire.',
    ],
  ],
  wick: [['Galena', 'I can see the outline of our street. One more lantern.']],
  light: [
    [
      'Dad’s notebook',
      'I cut the town into six islands so the broken furnace won’t pull us all down.',
    ],
    [
      'Dad’s notebook',
      'I have to hold the release lever down here. When the bell finishes ringing, the furnace will fall.',
    ],
    [
      'Dad’s notebook',
      'Gale, climb the seven steps to Uncle Zephyr. Tell him to let the bell ring.',
    ],
  ],
  5: [
    [
      'Galena',
      'Dad stayed on the furnace to cut us free. He wants Uncle Zephyr to start time again.',
    ],
    [
      'Galena',
      'The way to Uncle’s tower is gone. But this is the board Dad built to teach me to climb.',
    ],
    [
      'Galena',
      'Slide each stone onto its number and we’ll have our stairs back.',
    ],
  ],
  stairs: [
    ['Agathe', 'She plays the sound of a door closing, then two knocks.'],
    [
      'Galena',
      'I remember. Dad sent you up the stairs to wake me. You’ve been carrying his last knock all this way.',
    ],
  ],
  6: [
    [
      'Zephyr',
      'Eleven years, Gale. That’s how long I’ve held this one minute for my brother.',
    ],
    [
      'Galena',
      'It feels like this morning. Uncle, the town can’t stay frozen forever.',
    ],
    [
      'Zephyr',
      'If I let go, your father falls with the furnace. I won’t lose him!',
    ],
    [
      'Galena',
      'The air crystal has him trapped. Help me break its hold, Agathe.',
    ],
  ],
  air: [
    ['Zephyr', 'I tried every way down. There’s no way to bring him back.'],
    ['Galena', 'Dad knew. He asked me to tell you to let the bell ring.'],
    ['Zephyr', 'I’ve forgotten what my brother’s voice sounds like.'],
    [
      'Agathe',
      'A boot scrapes the kitchen step. She plays a sound she saved long ago.',
    ],
    ['Dad’s voice', 'You two still standing there? Supper’s getting cold.'],
    ['Galena', 'Give me your hand, Uncle. We’ll let go together.'],
  ],
  7: [
    [
      'Galena',
      'The town is safe. Dad’s gone. But his last message is still inside this clock.',
    ],
    ['Agathe', 'She taps a brass plate under the six bells.'],
    [
      'The brass plate',
      'Light all six to open the clock. Each bell flips its own light and the lights next to it.',
    ],
  ],
  awake: [
    ['The Pendulum', 'Hold the minute. Hold the minute.'],
    [
      'Galena',
      'The clock’s guardian is repeating the old order. We have to stop it to hear Dad.',
    ],
  ],
  still: [
    [
      'Galena',
      'There’s his knock. Come on, Agathe. Let’s go to the clock and answer him.',
    ],
  ],
  keep: [
    [
      'Galena',
      'The chime taps against my satchel when I walk. Two knocks with every other step.',
    ],
    [
      'Zephyr',
      'I can tell it’s you halfway up the street. Just like your dad.',
    ],
  ],
  send: [
    [
      'Galena',
      'We hung Dad’s chime under the ferry. Now everyone who rides home hears it.',
    ],
    [
      'Zephyr',
      'Some mornings I ride all the way out and back just to hear it.',
    ],
  ],
}

// Reconstruct the story from milestones, including saves made before dialogue existed.
export function storySoFar(s) {
  const visited = (i) => (i === s.isle ? s : s.history?.[i])
  const seen = (key) => s.memories?.includes(key)
  const ending =
    visited(7)?.ending || (seen('keep') ? 'keep' : seen('send') ? 'send' : null)
  const reached = Math.max(
    s.isle,
    ...chapters.map((_, i) => (visited(i + 1) || seen(i + 1) ? i + 1 : 0)),
  )
  const notes = [
    'I’m Galena. The ground split while Dad was at the foundry. Our signal is two knocks. It means “I’m here.”',
  ]
  let goal =
    'Find Agathe, my flying stone companion. She was with Dad when the town broke apart.'
  if (s.companion || reached > 1) {
    notes.push(
      'Agathe brought me Dad’s map. He marked a route across the islands to the foundry.',
    )
    goal =
      'Follow Dad’s map to the foundry. The three floor switches power the portal.'
  }
  if (reached >= 2)
    goal =
      'Reach the shift bell on the far bank. It opens the way to Dad’s forge.'
  if (seen('bell') || visited(2)?.pads?.some(Boolean) || reached > 2) {
    notes.push(
      'The shift bell froze halfway through a note. Ferrum, the smith who worked with Dad, is at the forge.',
    )
    goal =
      'Stop Ferrum and cleanse the fire crystal controlling him. He saw what happened to Dad.'
  }
  if (seen('fire') || visited(3)?.purified || reached > 3) {
    notes.push(
      'The furnace broke loose. Uncle Zephyr stopped time so Dad could save the town. Agathe woke me with a recording of Dad’s knock.',
    )
    goal =
      'Find Dad’s emergency plan. Use Ferrum’s fire on both lanterns to reveal the hidden ink.'
  }
  if (
    seen('light') ||
    visited(4)?.lit?.filter(Boolean).length === 2 ||
    reached > 4
  ) {
    notes.push(
      'Dad cut the town into six islands. When time starts again, the furnace will fall with him still at the release lever.',
    )
    goal =
      'Rebuild the stairs and reach Uncle Zephyr. Dad wants him to let time resume.'
  }
  if (seen('stairs') || visited(5)?.stairs)
    goal = 'Climb to the tower. Tell Uncle Zephyr what Dad wrote.'
  if (reached >= 6) {
    notes.push(
      'Uncle has held one minute for eleven years. He can’t bear to lose his brother.',
    )
    goal =
      'Free Uncle Zephyr from the air crystal so we can let the town live again.'
  }
  if (seen('air') || visited(6)?.purified || reached >= 7) {
    notes.push(
      'We let the bell ring. Dad died when the furnace fell. The six islands are safe and time is moving again.',
    )
    goal =
      'Follow the seventh chime. Light all six bells to reach Dad’s last recording.'
  }
  if (seen('awake') || visited(7)?.bells?.filter(Boolean).length === 6)
    goal = 'Stop the Pendulum. It still guards the recording inside the clock.'
  if (seen('still'))
    goal = 'Answer Dad’s two knocks at the clock to hear his goodbye.'
  if (ending) {
    notes.push(
      ending === 'keep'
        ? 'I carry Dad’s chime on my satchel. I hear him with every step.'
        : 'I hung Dad’s chime on the ferry so the whole town can hear it.',
    )
    goal =
      'Our journey is complete. I can revisit the islands and uncover the stories inside the artifacts.'
  }
  return { goal, notes, ending }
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
    p.speech = Math.max(3.2, 1.1 + text.length * 0.049)
  }
}
