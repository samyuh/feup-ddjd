import './chimes.mjs'
import { solution } from './board.mjs'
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
          export function ferry(){
            return rides.find(r=>!r.lift)
          }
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
 if(i===1)state.y=51.43 // height from a pre-arcade checkpoint
 if(i===3)state.foes[0].target={kind:'slam',x:1,y:54,z:2,r:3}
 await start(state)
 const l=levels[i-1]
 const surfaces=[...Object.values(l.portals),...l.plates].map(([x,y,z])=>[x,y,z,world.floor(x,y,z)])
 const begin=[s.x,s.y,s.z]
 if(i===1&&s.y<52.1)throw Error('Restored inside road')
 if(i===3&&s.foes[0].target)throw Error('Old attack resumed without timing')
 for(const e of s.foes){
   if(Math.abs(world.floor(e.x,e.y,e.z)-e.y)>.05)throw Error('Floating '+e.name)
 }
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
 const verify=(value,message)=>{if(!value)throw Error(message)}
 const step=(n=1)=>{
   for(let j=0;j<n;j++){move(.025);clock+=.025}
 }
 const place=(x,y,z,yaw=0)=>{
   Object.assign(s,{x,y,z,yaw})
   Object.assign(p,{vy:0,air:false,angle:yaw})
 }
 const render=()=>{world.draw(s,.025,clock,p);hud()}
 window.motionSample=(frames)=>{
   for(let j=0;j<frames;j++){step();render()}
   return [s.y,p.vy,!!p.air,p.dash,p.landing]
 }
 window.enterBoard=()=>{
   place(-24.68,72.38,10.9,Math.PI/2)
   step(18)
   verify(near()?.[1]==='board','No board '+[s.x,s.y,s.z,p.air,world.floor(s.x,73,s.z)])
   interact()
   render()
 }
 window.boardStep=()=>{
   step(32)
   render()
   return p.board.cells
 }
 window.solve=(route)=>{
   for(const [rank,dest] of route){
     boardInput('Digit'+rank)
     boardCommand(dest)
     step(32)
   }
   render()
   verify(s.stairs&&!p.board.open&&s.powers===3,'Failed board solve '+p.board.cells)
   const heights=s.blocks.map(([x,y,z])=>world.floor(x,y+7,z)-y)
   for(let i=0;i<7;i++)verify(Math.abs(heights[i]-p.board.numbers[i])<.4,'Stone collision mismatch '+heights)
   const saved=JSON.parse(localStorage.getItem('obsidia-original-v1'))
   verify(saved.stairs&&saved.powers===3,'Solution missing from save')
 }
 window.climb=()=>{
   const path=[1,2,3,4,5,6,7].map(n=>s.blocks[p.board.numbers.indexOf(n)])
   path.push([-16.4,80.05,16.9])
   let prev=s.y
   const reached=[]
   step(18)
   for(const [x,y,z] of path){
     p.jumpBuffer=.14
     for(let j=0;j<40;j++){
       if(Math.hypot(s.x-x,s.z-z)>.09){
        s.yaw=Math.atan2(x-s.x,z-s.z)
        keys.add('KeyW')
       }else keys.clear()
       step()
     }
     keys.clear()
     reached.push([s.x,s.y,s.z])
     verify(s.y>prev+.52,'Blocked step '+reached.length+' at '+JSON.stringify(reached))
     prev=s.y
   }
   const saved=JSON.parse(localStorage.getItem('obsidia-original-v1'))
   verify(saved.tier===1&&saved.y>80,'No checkpoint after stairs')
   return prev
 }
 window.light=()=>{
   s.powers=2
   const item=s.items.find(item=>item[0]==='Scroll')
   place(...item.slice(1))
   interact()
   verify(s.scroll&&!ready(s),'Scroll gate')
   for(const [i,[x,y,z]] of lanterns.entries()){
     place(x+5.25,52.65,z,-Math.PI/2)
     render()
     attack(true)
     step(35)
     verify(s.lit[i],'Lantern failed '+JSON.stringify([i,s.lit,s.spell,s.ammo,p.shots.length,s.x,s.y,s.z]))
   }
   render()
   verify(ready(s),'Lantern gate')
 }
 window.testRide=()=>{
   const [x,y,z]=levels[1].props.find(a=>a.name==='elevation_platform').p
   place(x,world.floor(x,y+1,z),z)
   const start=s.y
   step(144)
   verify(Math.abs(s.y-start-7)<.12,'Lift '+[start,s.y,x,z])
   verify(p.ride?.lift,'No lift under feet')
   p.jumpBuffer=.14
   step(3)
   verify(!p.ride&&p.air,'Jump stuck on lift')
   const ride=world.ferry()
   const pos=ride.group.position
   place(pos.x,world.floor(pos.x,pos.y+1,pos.z),pos.z)
   const baseline=localStorage.getItem('obsidia-original-v1')
   let top=-Infinity
   for(let j=0;j<320;j++){
     step()
     verify(p.ride===ride&&Math.abs(s.x-pos.x)<.01,'Ferry lost rider at '+j)
     top=Math.max(top,pos.y)
   }
   verify(top>ride.path[0][1]+.2,'Ferry follows curved arc')
   save()
   verify(baseline===localStorage.getItem('obsidia-original-v1'),'Saved on moving surface')
   p.jumpBuffer=.14
   step(4)
   verify(!p.ride&&p.air,'Ferry retained airborne rider')
   return [start,s.y]
 }
 window.shots=()=>{
   s.companion=true
   p.aim=true
   s.pitch=-.4
   render()
   attack(true)
   verify(p.shots.length===1&&s.ammo===5,'No free shot')
   step(85)
   verify(!p.shots.length,'Shot never expired')
   reload()
   step(62)
   verify(s.ammo===6,'Reload')
   usePower()
   verify(p.shield>0&&s.mana===3,'Guard')
   p.aim=false
 }
 const duelUntil=(e,stop)=>{
   for(let j=0;j<1200&&!stop();j++){
     verify(!dialog,'Unexpected dialog during duel '+dialog)
     if(s.hp<55&&s.food)heal()
     if(e.target&&e.wait<.3&&p.power<=0&&s.mana>=3){
       equip(0)
       usePower()
     }
     if(s.isle>=6)equip(1)
     if(!e.enraged||!stopAtWarning){
       if(p.attack<=0&&p.reload<=0&&s.ammo)attack(true)
     }
     step()
   }
   verify(stop(),'Duel stalled '+JSON.stringify([s.hp,e.hp,e.x,e.z,e.round]))
 }
 let stopAtWarning=true
 window.warden=()=>{
   stopAtWarning=true
   const e=s.foes[0]
   place(e.x+5.5,e.y,e.z, -Math.PI/2)
   s.powers=s.isle>=6?3:1
   equip(s.powers-1)
   render()
   attack(true)
   step(20)
   verify(p.lock===e,'No automatic warden lock')
   const toggle=()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyL'}))
   toggle()
   step(2)
   verify(!p.lock,'Camera did not stay released')
   toggle()
   verify(p.lock===e,'Lock key did not select a visible warden')
   verify(e.hp<e.max,'Projectile missed '+[e.hp,s.ammo,p.shots.length])
   duelUntil(e,()=>e.enraged&&e.target?.follow&&e.wait<.7)
   verify(e.hp>0&&e.hp<e.max*.5,'Phase trigger')
   // The duel advances without rendering. Give the camera and pose the same
   // elapsed blend time as live play before inspecting the warning.
   world.draw(s,.48,clock,p)
   render()
   verify(document.querySelector('#cue').textContent.includes('1/2'),'Unmarked paired attack')
   verify(!document.querySelector('#voice').textContent,'Dialogue obscures warning')
 }
 window.cleanse=()=>{
   const e=s.foes[0]
   stopAtWarning=false
   duelUntil(e,()=>e.hp===0)
   step(60)
   verify(!p.lock,'Defeated warden retained camera lock')
   const [x,y,z]=levels[s.isle-1].props.find(a=>/^(air|fire)_hub/.test(a.name)).p
   place(x+11.2,world.floor(x+11.2,y+2,z),z,-Math.PI/2)
   step(3)
   verify(near()?.[1]==='clean','No ritual '+[s.x,s.y,s.z,JSON.stringify(near())])
   interact()
   step(Math.floor(p.ritual.duration*22))
   render()
   verify(!s.purified&&p.ritual,'Did not animate')
 }
 window.afterRitual=()=>{
   if(s.isle===3)step(Math.ceil((p.ritual.duration-p.ritual.t)/.025)+1)
   verify(!p.ritual&&s.purified&&ready(s),'Ritual did not complete')
   verify(s.powers===(s.isle===3?2:3),'Power missing')
   verify(dialog===(s.isle===6?'win':''),'Win state')
   render()
 }
 window.bellTest=async()=>{
   verify(s.isle===7&&s.history[6].purified,'Missing sixth island')
   step(5);render()
   const pull=i=>{place(...bells[i],Math.PI);step();interact()}
   pull(1)
   await start(JSON.parse(localStorage.getItem('obsidia-original-v1')))
   verify(s.bells.join()==='true,true,true,false,false,false','Bell state lost')
   pull(4)
   verify(tuned(s)&&s.foes[0].hp===620,'Dormant guardian')
   step(10)
   window.warden()
 }
 window.answerTest=async()=>{
   const e=s.foes[0]
   stopAtWarning=false
   duelUntil(e,()=>e.hp===0)
   step(60)
   const resume=localStorage.getItem('obsidia-original-v1')
   for(const choice of ['keep','send']){
    await start(JSON.parse(resume))
    place(...heart);step(2);interact()
    verify(dialog==='win'&&document.querySelector('[data-act=keep]'),'Missing final choice')
    act(choice)
    verify(s.ending===choice&&s.memories.includes(choice),'Missing ending')
    act('back')
    await start(arrive(6,s))
    verify(s.purified&&s.history[7].ending===choice,'Lost progress returning')
    await start(arrive(7,s))
    verify(s.ending===choice&&!s.foes[0].hp,'Boss respawn')
   }
 }
 window.openArchive=async()=>{
  const journeyState=arrive(1)
  Object.assign(journeyState,{memories:[1,'join','bell','fire','scroll','stairs','air','still'],companion:true,powers:3})
  await start(journeyState)
  step(5)
  journal()
  act('artifacts')
  verify(world.collection({memories:[],isle:6,companion:true,purified:true}).length===7,'Legacy save missing artifacts')
  verify(world.collection(s).length===8,'Missing artifacts')
  for(let i=0;i<8;i++){
   const fragment=document.querySelector('#fragment').textContent
   act('turn')
   verify(document.querySelector('#fragment').textContent!==fragment,'Unreadable reverse')
   act('next')
  }
 }
 window.enterTrial=(key,route)=>{
  browse(world.collection(s).findIndex(a=>a[0]===key))
  act('lock')
  act('tile0');act('undo')
  for(const i of route)act('tile'+i)
  verify(puzzle.solved(),'Puzzle cannot open '+key)
  act('archive')
  act('lock')
  verify(puzzle.solved()&&JSON.parse(localStorage.getItem('obsidia-original-v1')).locks[key].length===route.length,'Puzzle progress lost')
  act('duel')
 }
 window.beatTrial=()=>{
  const e=s.foes[0]
  stopAtWarning=false
  duelUntil(e,()=>e.hp===0)
  step(60)
  verify(dialog==='win'&&journey.victories.includes(s.trial),'Trial incomplete')
  const stored=JSON.parse(localStorage.getItem('obsidia-original-v1'))
  verify(stored.isle===1&&!stored.trial&&stored.victories.includes(s.trial),'Trial overwrote save')
  act('leaveTrial')
 }
 window.interactions=async()=>{
 await start(arrive(1))
 const visit=([x,y,z])=>{Object.assign(s,{x,y,z});move(.02)}
 const tap=(code)=>{ window.dispatchEvent(new KeyboardEvent('keydown',{code}));window.dispatchEvent(new KeyboardEvent('keyup',{code})) }
 tap('KeyX')
 verify(s.mineral===0&&document.querySelector('#toast').textContent.includes('Isle 1 switch'),'Missing mineral unlock hint')
 visit(agathe)
 if(!s.companion)throw Error('Missing Agathe')
 for(const pos of levels[0].plates)visit(pos)
 if(!ready(s))throw Error('Switches inactive')
 verify(available(s).length===4&&s.mineral===3,'Mineral progression')
 const spell=s.spell
 tap('KeyX')
 verify(s.mineral===0,'Cycle back to Prism')
 tap('KeyI')
 tap('KeyX')
 verify(s.mineral===1&&document.querySelector('.minerals [aria-pressed=true]').textContent.includes('Garnet'),'Inventory mineral selection')
 tap('KeyI')
 tap('KeyX')
 hud()
 verify(s.mineral===2&&s.spell===spell&&document.querySelector('.mineral').textContent.includes('+20 HP'),'Passive bonus HUD and independent spell')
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
  checkCombat(
    await server.ssrLoadModule('/src/combat.js'),
    await server.ssrLoadModule('/src/motion.js'),
  )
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
  await page.evaluate(() => {
    const start = document.querySelector('[data-act=new]')
    start.click()
    start.click()
  })
  await page.keyboard.press('Enter')
  await page.waitForSelector('main', { timeout: 30000 })
  const dimensions = await page
    .locator('canvas')
    .evaluate((el) => [el.width, el.height])
  assert.deepEqual(dimensions, ultra ? [3840, 2160] : [960, 540])
  await page.keyboard.press('Escape')
  await page.click('[data-act=home]')
  await page.click('[data-act=continue]')
  await page.waitForSelector('main')
  await page.keyboard.press('j')
  const recap = page.locator('.chronicle')
  assert.match(await recap.innerText(), /two knocks/i)
  assert.doesNotMatch(await recap.innerText(), /Zephyr|eleven years|furnace/)
  await page.keyboard.press('j')
  await page.keyboard.press('Space')
  for (const [name, frames] of [
    ['rise', 7],
    ['apex', 9],
    ['reach', 11],
    ['land', 8],
    ['stand', 10],
    ['burst', 5],
    ['recover', 12],
  ]) {
    if (name === 'burst') await page.keyboard.press('v')
    const [y, vy, air, dash, landing] = await page.evaluate(
      (n) => window.motionSample(n),
      frames,
    )
    if (name === 'rise') assert.ok(air && vy > 0)
    if (name === 'reach') assert.ok(air && vy < 0)
    if (name === 'land') assert.ok(!air && landing > 0)
    if (name === 'burst') assert.ok(dash > 0)
    if (name === 'recover') assert.ok(!air && dash <= 0 && Number.isFinite(y))
    if (process.env.CAPTURE)
      await page.screenshot({ path: '/tmp/move-' + name + '.png' })
  }
  for (let i = 1; i <= 6; i++) {
    const r = await page.evaluate((n) => window.check(n), i)
    console.log(i, r)
    assert.equal(r.dialog, '')
    assert.ok(r.begin[1] > 40)
    assert.notDeepEqual(r.begin, r.end)
    for (let [, y, , floor] of r.surfaces) assert.ok(Math.abs(y - floor) < 2)
    if (process.env.CAPTURE)
      await page.screenshot({ path: '/tmp/isle' + i + '.png' })
    const capture = async (name) => {
      if (process.env.CAPTURE)
        await page.screenshot({ path: '/tmp/' + name + '.png' })
    }
    if (i === 6) {
      await page.keyboard.press('i')
      await page.click('article [data-act=story]')
      assert.match(await recap.innerText(), /eleven years/)
      assert.doesNotMatch(await recap.innerText(), /Dad died/)
      await page.keyboard.press('Escape')
      assert.ok(await page.locator('[data-act=artifacts]').isVisible())
      await page.keyboard.press('i')
    }
    if (i === 1) await page.evaluate(() => window.shots())
    if (i === 2)
      console.log('lift', await page.evaluate(() => window.testRide()))
    if (i === 4) await page.evaluate(() => window.light())
    if (i === 5) {
      await page.evaluate(() => window.enterBoard())
      await page.click('[data-cell="0"]')
      await page.evaluate(() => window.boardStep())
      await capture('board')
      await page.click('[data-cell="24"]')
      assert.equal((await page.evaluate(() => window.boardStep()))[6], 24)
      await page.keyboard.press('ArrowRight')
      assert.equal((await page.evaluate(() => window.boardStep()))[6], 25)
      await page.keyboard.press('z')
      assert.equal((await page.evaluate(() => window.boardStep()))[6], 24)
      await page.keyboard.press('r')
      await page.evaluate((route) => window.solve(route), solution)
      await capture('stairs')
      console.log('Ascent', await page.evaluate(() => window.climb()))
    }
    if (i === 3 || i === 6) {
      await page.evaluate(() => window.warden())
      await capture('boss' + i)
      await page.evaluate(() => window.cleanse())
      await capture('clean' + i)
      if (i === 6) await page.keyboard.press('Enter')
      await page.evaluate(() => window.afterRitual())
      await capture('end' + i)
    }
  }
  await page.click('[data-act=ascend]')
  await page.waitForSelector('#chimes b')
  if (process.env.CAPTURE) await page.screenshot({ path: '/tmp/isle7.png' })
  await page.evaluate(() => window.bellTest())
  if (process.env.CAPTURE) await page.screenshot({ path: '/tmp/boss7.png' })
  await page.evaluate(() => window.answerTest())
  console.log(
    'Verified seventh island, puzzle reload, Pendulum, both endings and return',
  )
  await page.evaluate(() => window.openArchive())
  const routes = {
    bell: [0, 2, 6, 9, 10, 12, 17, 18, 20, 23],
    fire: [0, 0, 1, 3, 4, 4, 5, 6, 7, 8],
    stairs: [
      0, 7, 4, 13, 2, 5, 16, 23, 14, 3, 6, 15, 12, 9, 18, 21, 10, 1, 8, 19, 22,
      11, 20, 17, 24,
    ],
  }
  for (const [key, route] of Object.entries(routes)) {
    await page.evaluate(([k, r]) => window.enterTrial(k, r), [key, route])
    await page.waitForSelector('main:visible')
    await page.waitForSelector('#overlay', { state: 'hidden', timeout: 45000 })
    await page.evaluate(() => window.warden())
    if (process.env.CAPTURE)
      await page.screenshot({ path: '/tmp/trial-' + key + '.png' })
    await page.evaluate(() => window.beatTrial())
    await page.waitForSelector('#overlay', { state: 'hidden', timeout: 45000 })
    console.log('Won trial', key)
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
    if (new URL(url).pathname === '/dawn.jpg')
      assert.deepEqual([w, h], [6144, 3456])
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
