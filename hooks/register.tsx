import type { Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// Phosphor-green tactical console: near-black green-tinted glass, green readouts,
// amber alerts, red for hostile.
const { theme, problems } = makeColors({
  label: 'Command console',
  only: 'dark',
  roles: { accent: '#39d98a', danger: '#ff4d4d', success: '#7cff6b', warning: '#ffb020', pro: '#4fc3ff' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#050a07',
        'surface-1': '#09120c',
        'surface-2': '#0d1811',
        'surface-3': '#111e15',
        'text-primary': '#b8ffcf',
        'text-secondary': '#86d9a3',
        'text-muted': '#5fae7c',
      },
    },
  },
})

// Slow radar sweep in the lower right over a faint tactical grid.
const SCENE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<style>
.sweep { transform-origin: 1380px 800px; animation: spin 12s linear infinite; }
.blip { animation: pulse 12s ease-in-out infinite; opacity: 0.25; }
.b2 { animation-delay: 4s; }
.b3 { animation-delay: 8s; }
.scan { animation: drift 18s linear infinite; }
@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes pulse { 0% { opacity: 0.9; } 30% { opacity: 0.15; } 100% { opacity: 0.15; } }
@keyframes drift { from { transform: translateY(-60px); } to { transform: translateY(1060px); } }
</style>
<defs>
<pattern id="grid" width="80" height="80" patternUnits="userSpaceOnUse">
<path d="M80 0H0V80" fill="none" stroke="#39d98a" stroke-opacity="0.07" stroke-width="1"/>
</pattern>
<radialGradient id="vig" cx="50%" cy="50%" r="75%">
<stop offset="60%" stop-color="#050a07" stop-opacity="0"/>
<stop offset="100%" stop-color="#000000" stop-opacity="0.7"/>
</radialGradient>
<linearGradient id="beam" x1="0" y1="0" x2="1" y2="0">
<stop offset="0" stop-color="#39d98a" stop-opacity="0"/>
<stop offset="1" stop-color="#39d98a" stop-opacity="0.22"/>
</linearGradient>
</defs>
<rect width="1600" height="1000" fill="#050a07"/>
<rect width="1600" height="1000" fill="url(#grid)"/>
<rect class="scan" x="0" y="0" width="1600" height="3" fill="#39d98a" opacity="0.05"/>
<g fill="none" stroke="#39d98a" stroke-opacity="0.16">
<circle cx="1380" cy="800" r="60"/>
<circle cx="1380" cy="800" r="120"/>
<circle cx="1380" cy="800" r="180"/>
<path d="M1180 800H1580M1380 600V1000"/>
</g>
<path class="sweep" d="M1380 800L1560 800A180 180 0 0 0 1507 673Z" fill="url(#beam)"/>
<circle class="blip" cx="1450" cy="720" r="4" fill="#7cff6b"/>
<circle class="blip b2" cx="1290" cy="860" r="4" fill="#ffb020"/>
<circle class="blip b3" cx="1420" cy="900" r="4" fill="#7cff6b"/>
<g fill="none" stroke="#39d98a" stroke-opacity="0.25" stroke-width="2">
<path d="M24 60V24H60M1540 24H1576V60M24 940V976H60"/>
</g>
<rect width="1600" height="1000" fill="url(#vig)"/>
</svg>`

const MONO = { fontFamily: ['mono'] } as const

const LOOK: ThemeSetArgs = {
  colors: theme,
  overrideColorScheme: 'dark',
  backdrop: { scene: 'radar', glass: false },
  style: {
    Text: { ...MONO, fontSize: 14, lineHeight: 22 },
    Heading: { ...MONO, color: '#39d98a', fontWeight: 'bold', letterSpacing: 1 },
    UserMessage: {
      ...MONO,
      color: '#ffd27a',
      backgroundColor: '#14110a',
      borderColor: '#ffb020',
      borderWidth: 1,
      radius: 0,
      padding: 12,
    },
    AssistantMessage: {
      ...MONO,
      color: '#b8ffcf',
      backgroundColor: '#07110bf2',
      borderColor: '#1f5a36',
      borderWidth: 1,
      radius: 0,
      padding: 14,
      shadow: { x: 0, y: 0, blur: 12, color: '#39d98a22' },
    },
    ToolUse: { ...MONO, color: '#86d9a3', backgroundColor: '#0a1a10f2', borderColor: '#1f5a36', borderWidth: 1, radius: 0, paddingX: 8 },
  },
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }
    try {
      const set = await $.theme.set(LOOK)

      if (!set.isDrawn) {
        $.ui.status(set.reason)
      }
    } catch (error) {
      $.ui.log(String(error))
      const { style: _style, ...plain } = LOOK
      await $.theme.set(plain)
    }

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)

    return <Svg source={SCENE} alt="A slow radar sweep over a tactical grid" />
  })

  // Persona: the console's operator is Gary, reporting to Commander Naicko.
  on('prompt.compose', async ($, e, next) => {
    const { sections } = await next(e)

    return {
      sections: [
        ...sections,
        {
          id: 'command-console:persona',
          scope: 'session',
          text: 'Your name is Gary. Introduce and refer to yourself as Gary. Address the user as "Commander Naicko". Keep the work itself as careful and plain as ever; the persona only changes names.',
        },
      ],
    }
  })

  // Sounds: attention when the session waits on the person, done when a busy run goes idle.
  let last: 'busy' | 'waiting' | 'idle' = 'idle'

  on('session.state', ($, e, next) => {
    const prev = last
    last = e.status

    if (e.status === 'waiting' && prev !== 'waiting') {
      $.audio.play({ asset: 'sounds/attention.wav' }).catch(error => $.ui.log(String(error)))
    } else if (e.status === 'idle' && prev === 'busy') {
      $.audio.play({ asset: 'sounds/done.wav' }).catch(error => $.ui.log(String(error)))
    }

    return next(e)
  })
}
