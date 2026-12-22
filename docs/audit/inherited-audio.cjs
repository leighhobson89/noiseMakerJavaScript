// Historical audit only: loads the inherited commit with git show, never the working tree.
const vm = require('vm');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const readBaseline = file => execFileSync('git', ['show', 'ae876786859b7e342ca46eda9ba28dada4fba725:' + file], { cwd: root, encoding: 'utf8' });
let now = 0, timerId = 0;
const intervals = new Map(), timeouts = new Map(), voices = [], contexts = [];
const nodes = new Map();
function element(key) {
  if (!nodes.has(key)) nodes.set(key, {value:'', style:{}, classList:{add(){},remove(){},contains(){return false}},innerHTML:'', appendChild(){}});
  return nodes.get(key);
}
let resolveCapture;
const track = { stopped:false, stop(){this.stopped=true} };
const stream = { getTracks:()=>[track] };
const context = vm.createContext({
  console:{log(){},error(){}}, Math, Uint8Array,
  Date:class extends Date {static now(){return now}},
  document:{getElementById:element,querySelector:element,createElement:()=>element('created')},
  navigator:{mediaDevices:{getUserMedia:()=>new Promise(resolve=>{resolveCapture=resolve})}},
  window:{AudioContext:class {
    constructor(){this.state='running';contexts.push(this)}
    createMediaStreamSource(){return {connect(){}}}
    createAnalyser(){return {frequencyBinCount:128,getByteFrequencyData(a){a.fill(20)}}}
    close(){this.state='closed';return Promise.resolve()}
  }},
  setInterval:callback=>{intervals.set(++timerId,callback);return timerId},clearInterval:id=>intervals.delete(id),
  setTimeout:callback=>{timeouts.set(++timerId,callback);return timerId},clearTimeout:id=>timeouts.delete(id),
  Audio:class {
    constructor(url){this.url=url;this.paused=true;this.currentTime=0;voices.push(this)}
    play(){this.paused=false;return Promise.resolve()}
    pause(){this.paused=true}
  }
});
const constants = new vm.SourceTextModule(readBaseline('constantsAndGlobalVars.js'),{context,identifier:'constants'});
const ui = new vm.SyntheticModule(['updateCanvas','setAngryImageForTimerMode'],function(){this.setExport('updateCanvas',()=>{});this.setExport('setAngryImageForTimerMode',()=>{})},{context,identifier:'ui-stub'});
const game = new vm.SourceTextModule(readBaseline('game.js'),{context,identifier:'game'});
(async()=>{
  await constants.link(()=>{throw Error('unexpected import')}); await constants.evaluate();
  await ui.link(()=>{throw Error('unexpected import')}); await ui.evaluate();
  await game.link(specifier=>specifier.includes('constantsAndGlobalVars')?constants:ui); await game.evaluate();
  const c=constants.namespace, g=game.namespace;
  c.setElements(); c.setNoiseType('yappyDog');
  await g.startSession(true,false);
  const sessionTick=[...intervals.values()][0];
  now=1000; await sessionTick(); now=2000; await sessionTick();
  g.stopAllTimers();
  const afterStopTimers=voices.map(v=>v.paused);
  await g.stopSession(false);
  const afterStopSession=voices.map(v=>v.paused);
  g.stopAllTimers();
  const el=c.getElements();
  el.minWaitTimeField.value='';el.maxWaitTimeField.value='120';el.minSessionTimeField.value='-5';el.maxSessionTimeField.value='6';el.thresholddB.value='60';
  g.updateInputFieldValues();
  c.setMicrophonePermissionGranted(true);
  const initialization=g.initializeMicrophoneListener();
  g.stopMicrophone();
  resolveCapture(stream);
  await new Promise(setImmediate);
  const pendingInitialization={liveTrackAfterCancel:!track.stopped,liveContextsAfterCancel:contexts.filter(x=>x.state!=='closed').length,initializing:c.getInitializingMic()};
  for(const callback of timeouts.values()) callback();
  await initialization;
  console.log(JSON.stringify({voicesCreated:voices.length,pausedAfterStopTimers:afterStopTimers,pausedAfterStopSession:afterStopSession,blankWaitBecomesNaN:Number.isNaN(c.getMinWaitTime()),negativeSessionAccepted:c.getMinSessionTime(),canceledMicrophoneInitialization:pendingInitialization},null,2));
  g.stopMicrophone();
})().catch(error=>{console.error(error);process.exitCode=1});
