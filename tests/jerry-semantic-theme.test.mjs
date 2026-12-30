import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const css=readFileSync(new URL('../src/jerry-semantic-theme.css',import.meta.url),'utf8');
const tokens=Object.fromEntries([...css.matchAll(/(--[\w-]+):\s*(#[\da-f]{6})\s*;/gi)].map(([,key,value])=>[key,value.toLowerCase()]));
function luminance(hex) {
 const channels=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
 const rgb=channels.map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
 return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
}
function contrast(fg,bg){
 assert.ok(tokens[fg],fg);assert.ok(tokens[bg],bg);
 const [a,b]=[fg,bg].map(k=>luminance(tokens[k]));
 return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
}
test('RC19 approved dusk semantic tokens are distinct and readable on every general surface',()=>{
 assert.deepEqual(['--wiki-bg','--wiki-surface','--wiki-raised','--wiki-selected','--wiki-text','--jerry-heading','--jerry-value','--wiki-muted'].map(k=>tokens[k]),['#1b2530','#24323f','#2d3d4b','#354c5d','#c5cbd0','#d8c9b0','#9fd3f5','#a4b0ba']);
 const surfaces=['--wiki-bg','--wiki-surface','--wiki-raised','--wiki-field','--jerry-hover'];
 for(const fg of ['--wiki-text','--wiki-muted','--jerry-heading','--jerry-value','--jerry-success','--jerry-danger','--wiki-accent']){
  for(const bg of surfaces)assert.ok(contrast(fg,bg)>=4.5,fg+' on '+bg+' = '+contrast(fg,bg));
 }
 assert.notEqual(tokens['--jerry-hover'],tokens['--wiki-selected']);
 for(const fg of ['--wiki-text','--wiki-muted-on-selected','--jerry-heading','--jerry-value','--jerry-success','--jerry-danger'])assert.ok(contrast(fg,'--wiki-selected')>=4.5,fg+' on selected = '+contrast(fg,'--wiki-selected'));
 for(const bg of [...surfaces,'--wiki-selected'])assert.ok(contrast('--wiki-focus',bg)>=3,bg);
});
test('RC19 theme explicitly preserves semantic gains/losses and is loaded after compatibility theme',()=>{
 assert.match(css,/\[data-change=up\].*?\{color:var\(--jerry-success\)\}/);
 assert.match(css,/\[data-change=down\].*?\{color:var\(--jerry-danger\)\}/);
 assert.match(css,/\.dummy-dps-banner b[\s\S]*?\{color:var\(--jerry-value\)/);
 const main=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');
 assert.ok(main.indexOf("import './jerry-light.css'")<main.indexOf("import './jerry-semantic-theme.css'"));
});

test('comparison directions preserve zero, positive, negative and unknown without guessing',async()=>{
 const {numericDirection,comparisonDirection}=await import('../src/semantic-number.ts');
 assert.equal(comparisonDirection(10,20),'up');
 assert.equal(comparisonDirection(20,10),'down');
 assert.equal(comparisonDirection(20,20),'equal');
 assert.equal(comparisonDirection(null,20),'unknown');
 assert.equal(numericDirection(NaN),'unknown');
 assert.equal(numericDirection(Infinity),'unknown');
 assert.equal(numericDirection(0),'equal');
});
test('RC21 warm neutral headings, learning-green and subdued warning roles are separate',()=>{
 assert.notEqual(tokens['--jerry-heading'],tokens['--jerry-warning']);
 assert.notEqual(tokens['--jerry-success'],tokens['--jerry-value']);
 assert.ok(contrast('--jerry-success','--jerry-success-soft')>=4.5);
 assert.ok(contrast('--jerry-success-border','--jerry-success-soft')>=3);
 assert.ok(contrast('--jerry-warning','--wiki-pending-soft')>=4.5);
 assert.ok(contrast('--jerry-locked','--wiki-bg')>=4.5);
 assert.match(css,/\.tg-node\.tg-taken \.tg-rank\s*\{\s*color:var\(--jerry-success\)/);
 assert.match(css,/\.tg-edge\.lit\s*\{stroke:var\(--jerry-success\)/);
 assert.match(css,/\.select-menu-option\.is-active\s*\{\s*background:var\(--jerry-hover\)/);
 assert.match(css,/\.select-menu-option\.is-selected\.is-active\s*\{\s*background:var\(--wiki-selected\)/);
});
