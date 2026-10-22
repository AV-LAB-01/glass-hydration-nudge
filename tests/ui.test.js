'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function load(demo, saved, blocked) {
  const elements = {};
  function element(tag, attrs) {
    const classes = new Set((attrs.class || '').split(' '));
    return { tagName: tag.toUpperCase(), textContent: '', innerHTML: '', style: {}, hidden: true, handlers: {},
      classList: { add: c => classes.add(c), remove: c => classes.delete(c), toggle: (c, on) => on ? classes.add(c) : classes.delete(c), contains: c => classes.has(c) },
      getAttribute: key => attrs[key], setAttribute: (key, value) => { attrs[key] = value; },
      addEventListener(type, fn) { this.handlers[type] = fn; },
      click() { if (this.handlers.click) this.handlers.click({target:this}); },
      querySelectorAll() { return this.buttons || []; }
    };
  }
  for (const match of html.matchAll(/<([a-z]+)\b([^>]*\bid="[^"]+"[^>]*)>/g)) {
    const attrs = Object.fromEntries([...match[2].matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1],m[2]]));
    elements[attrs.id] = element(match[1],attrs);
  }
  for (const id of ['interval-group','quiet-group']) {
    const source = html.slice(html.indexOf('id="' + id + '"')).split('</div>')[0];
    elements[id].buttons = [...source.matchAll(/<button([^>]*)>/g)].map(m => element('button',Object.fromEntries([...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map(a => [a[1],a[2]]))));
  }
  const timers = [], values = new Map(saved ? [['hydration-nudge-v1',JSON.stringify(saved)]] : []);
  const document = {body:{hasAttribute: () => demo}, getElementById: id => elements[id], addEventListener() {}};
  const context = { document, location:{protocol:'file:'}, navigator:{}, Date, console,
    setInterval: fn => {timers.push(fn);return 1;}, setTimeout: fn => { fn(); },
    localStorage: {getItem:key => values.get(key),setItem:(key,value) => values.set(key,value)} };
  if (blocked) Object.defineProperty(context,'localStorage',{get(){throw Error('Storage disabled');}});
  context.window = context; context.self = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root,'app.js'),'utf8'),context);
  for (const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(script[1],context);
  return {elements,timers,values};
}

test('phone layout uses device width and a flexible HUD', () => {
  assert.match(html,/width=device-width/);
  const css = fs.readFileSync(path.join(root,'styles.css'),'utf8');
  assert.match(css,/width: 100%; max-width: 600px/);
  assert.match(css,/counter-row[^}]*flex-wrap: wrap/);
});

test('page loads with blocked storage and START, PAUSE, RESET and logging work', () => {
  const {elements:e,timers} = load(false,null,true);
  e['start-btn'].click(); assert.equal(e['start-btn'].textContent,'PAUSE');
  timers[0]();
  e.plus.click(); assert.equal(e.count.textContent,'1');
  e.plus10.click(); assert.equal(e.count.textContent,'3');
  e.minus.click(); assert.equal(e.count.textContent,'2');
  e['start-btn'].click(); assert.equal(e['start-btn'].textContent,'START');
  e['reset-btn'].click(); assert.equal(e.countdown.textContent,'00:00');
});

test('demo advances time to fire a visible nudge and rolls over the log', () => {
  const {elements:e,values} = load(true);
  assert.equal(e['demo-controls'].hidden,false);
  e['start-btn'].click(); e.plus.click(); e.advance.click();
  assert.equal(e['tip-text'].textContent,require('../app.js').TIPS[0]);
  assert.match(e.history.innerHTML,/Time for a sip/);
  e['next-day'].click(); assert.equal(e.count.textContent,'0');
  assert.equal(values.has('hydration-nudge-v1'),false);
});

test('restored configuration selects the matching controls and ignores malformed history', () => {
  const {elements:e} = load(false,{sched:{interval:90,quietLabel:'sleep',status:'active',history:[null]}});
  assert.equal(e['interval-group'].buttons.find(b=>b.classList.contains('selected')).getAttribute('data-int'),'90');
  assert.equal(e['quiet-group'].buttons.find(b=>b.classList.contains('selected')).getAttribute('data-quiet'),'sleep');
  e['start-btn'].click(); assert.equal(e['start-btn'].textContent,'PAUSE');
});

test('build produces both pages with existing relative resources', () => {
  const result=spawnSync(process.execPath,['build.js'],{cwd:root,encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  for (const page of ['index.html','demo.html']) {
    const built=fs.readFileSync(path.join(root,'dist',page),'utf8');
    for(const match of built.matchAll(/(?:src|href)="([^"]+)"/g)) {
      assert.ok(!match[1].startsWith('/'),match[1]);
      assert.ok(fs.existsSync(path.join(root,'dist',match[1])),match[1]);
    }
  }
  assert.match(fs.readFileSync(path.join(root,'dist','demo.html'),'utf8'),/<body data-demo>/);
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'dist','manifest.json'),'utf8'));
  assert.equal(manifest.start_url,'./'); assert.equal(manifest.scope,'./');
  for(const icon of manifest.icons) assert.ok(fs.existsSync(path.join(root,'dist',icon.src)));
});

test('service worker keeps caches for other apps and installation paths', async () => {
  const handlers={},deleted=[];
  const scope='https://example.invalid/nested/hydrate/';
  const prefix='glass-hydration-nudge-'+scope+'-';
  const context={URL,Response,fetch:()=>Promise.reject(Error('offline')),self:{registration:{scope},clients:{claim:()=>Promise.resolve()},skipWaiting:()=>Promise.resolve(),addEventListener:(name,fn)=>handlers[name]=fn},
    caches:{keys:async()=>['other-app',prefix+'v1',prefix+'v2','glass-hydration-nudge-other-path-v2'],delete:async key=>deleted.push(key),match:async key=>key}};
  vm.runInNewContext(fs.readFileSync(path.join(root,'sw.js'),'utf8'),context);
  let pending; handlers.activate({waitUntil:p=>pending=p}); await pending;
  assert.deepEqual(deleted,[prefix+'v1']);
  handlers.fetch({request:{method:'GET',url:scope+'page',mode:'navigate'},respondWith:p=>pending=p});
  assert.ok(await pending);
  assert.ok(context.ASSETS.every(asset=>asset.startsWith('./')));
});

test('interval and quiet preset controls update the running schedule', () => {
  const {elements:e} = load(false);
  e['start-btn'].click();
  const interval = e['interval-group'].buttons.find(b => b.getAttribute('data-int') === '30');
  e['interval-group'].handlers.click({target:interval});
  assert.equal(e.countdown.textContent, '30:00');
  assert.equal(interval.getAttribute('aria-pressed'), 'true');
  const quiet = e['quiet-group'].buttons.find(b => b.getAttribute('data-quiet') === 'none');
  e['quiet-group'].handlers.click({target:quiet});
  assert.equal(quiet.getAttribute('aria-pressed'), 'true');
  assert.equal(e['quiet-badge'].style.display, 'none');
});
