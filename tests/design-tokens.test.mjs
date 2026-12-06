import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const tokens=JSON.parse(await readFile(new URL('../DESIGN_TOKENS.json',import.meta.url),'utf8'));
const luminance=hex=>{const [r,g,b]=hex.slice(1).match(/../g).map(c=>parseInt(c,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b;};
const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
test('current semantic tokens meet text and meaningful control contrast on their actual surfaces',()=>{const c=tokens.color;for(const bg of ['background','surface','surfaceActive','input'])for(const fg of ['text','textSecondary','error'])assert.ok(ratio(c[fg],c[bg])>=4.5,`${fg}/${bg} is ${ratio(c[fg],c[bg]).toFixed(2)}`);for(const bg of ['surface','surfaceActive','input'])for(const fg of ['border','primary'])assert.ok(ratio(c[fg],c[bg])>=3,`${fg}/${bg} control boundary`);for(const bg of ['borgLight','borgEasy','borgHard','borgMaximal'])assert.ok(ratio(c.onBorg,c[bg])>=4.5,`Borg label/${bg}`);assert.equal(tokens.size.touch,'3rem');});
