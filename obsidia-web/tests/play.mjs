import { checkCombat } from './combat.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
const server = await createServer({
  cacheDir: 'node_modules/.vite-test',
  server: { port: 5191 },
  plugins: [
    {
      name: 'original-isle-checks',
      transform(code, id) {
        if (id.endsWith('/src/world.js'))
          return (
            code +
            `
          export function basis(s,p){
            look(s,false)
            const f=camera.getWorldDirection(v());f.y=0;f.normalize()
            const r=v().setFromMatrixColumn(camera.matrixWorld,0)
            return [f,r,player.m.rotation.y]
          }
        `
          )
        if (!id.endsWith('/src/main.js')) return
        return (
          code.replaceAll('requestAnimationFrame(tick)', '') +
          `
 window.check = async (i) => {
 let state=arrive(1)
 for(let n=2;n<=i;n++)state=arrive(n,state)
 state.companion=i>1
 await start(state)
 const l=levels[i-1]
 const surfaces=[...Object.values(l.portals),...l.plates].map(([x,y,z])=>[x,y,z,world.floor(x,y,z)])
 const begin=[s.x,s.y,s.z]
 if(i===4)window.directions()
 
 keys.add('KeyW')
 for(let j=0;j<20;j++)move(.025)
 keys.clear()
 world.draw(s,.016,clock,p)
 const [f,,angle]=world.basis(s,p)
 if(-Math.sin(angle)*f.x-Math.cos(angle)*f.z<.99) throw Error('Model faces backwards')
 if(i===1){
 keys.add('KeyW')
 for(let j=0;j<20;j++)move(.025)
 keys.clear()
 if(s.x>20)throw Error('Blocked at spawn '+s.x+' '+s.y)
 }
 return {begin,end:[s.x,s.y,s.z],surfaces,dialog}
 }
 window.directions=()=>{
 const spawn={...s}
 for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
 for(const [key,axis,sign] of [['KeyW',0,1],['KeyS',0,-1],['KeyD',1,1],['KeyA',1,-1]]){
 Object.assign(s,{x:10,y:52.6468,z:0,yaw})
 p.vy=0
 keys.add(key);move(.025);keys.clear()
 const basis=world.basis(s,p)
 const d=basis[axis]
 const dot=(s.x-10)*d.x+s.z*d.z
 if(dot*sign<.1)throw Error('Inverted or obstructed '+key+' at '+yaw+' '+dot)
 }
 }
 Object.assign(s,spawn)
 }
 window.interactions=async()=>{
 await start(arrive(1))
 const visit=([x,y,z])=>{Object.assign(s,{x,y,z});move(.02)}
 visit(agathe)
 if(!s.companion)throw Error('Missing Agathe')
 for(const pos of levels[0].plates)visit(pos)
 if(!ready(s))throw Error('Switches inactive')
 visit(levels[0].portals[2]);interact()
 }
 `
        )
      },
    },
  ],
})
await server.listen()
const ultra = process.env.ULTRA === '1'
const browser = await chromium.launch({
  args: ultra
    ? ['--enable-gpu', '--use-angle=gl', '--ignore-gpu-blocklist']
    : ['--enable-unsafe-swiftshader'],
})
try {
  checkCombat(await server.ssrLoadModule('/src/combat.js'))
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  const errors = []
  const images = new Set()
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 400))
  })
  page.on('response', (r) => {
    if (/\.(png|jpe?g|webp|avif)($|\?)/i.test(r.url())) images.add(r.url())
    if (r.status() >= 400) errors.push(r.url())
  })
  if (!ultra)
    await page.addInitScript(() =>
      localStorage.setItem(
        'obsidia-settings',
        JSON.stringify({ ultra: false }),
      ),
    )
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('nav button')
  await page.click('[data-act=new]')
  await page.waitForSelector('main', { timeout: 30000 })
  const dimensions = await page
    .locator('canvas')
    .evaluate((el) => [el.width, el.height])
  assert.deepEqual(dimensions, ultra ? [3840, 2160] : [960, 540])
  await page.keyboard.press('Escape')
  await page.click('[data-act=home]')
  await page.click('[data-act=continue]')
  await page.waitForSelector('main')
  for (let i = 1; i <= 6; i++) {
    const r = await page.evaluate((n) => window.check(n), i)
    console.log(i, r)
    assert.equal(r.dialog, '')
    assert.ok(r.begin[1] > 40)
    assert.notDeepEqual(r.begin, r.end)
    for (let [, y, , floor] of r.surfaces) assert.ok(Math.abs(y - floor) < 2)
    if (process.env.CAPTURE)
      await page.screenshot({ path: '/tmp/isle' + i + '.png' })
  }
  await page.evaluate(() => window.interactions())
  await page.waitForFunction(() =>
    document.querySelector('#quest').textContent.includes('Isle 2'),
  )
  const used = [...images].map((url) => new URL(url).pathname).sort()
  assert.deepEqual(
    used,
    [
      '/dawn.jpg',
      '/firmament.jpg',
      '/skylight.jpg',
      '/stone.jpg',
      ...['agathe', 'galena', 'gravel', 'limestone', 'moss', 'slate'].map(
        (name) => '/maps/' + name + '.webp',
      ),
    ].sort(),
  )
  for (const url of images) {
    const [w, h] = await page.evaluate(async (src) => {
      const img = new Image()
      img.src = src
      await img.decode()
      return [img.naturalWidth, img.naturalHeight]
    }, url)
    assert.ok(
      w >= 4096 && h >= (url.includes('/maps/') ? 4096 : 2048),
      url + ' is ' + w + ' x ' + h,
    )
  }
  console.log('Verified', images.size, '4K or larger game images')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
