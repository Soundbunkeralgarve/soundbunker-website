import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../organiser-v2.js',import.meta.url),'utf8');
const routing='function portalPageFromLocation'+source.split('function portalPageFromLocation')[1].split('const LEGACY_CUTOFF')[0];
const context={URLSearchParams};
vm.runInNewContext(routing+'\nthis.route=portalPageFromLocation;',context);

test('Hub downloads survive direct links, legacy hashes and the sign-in return',()=>{
 for(const location of [{search:'?hub=1'},{hash:'#page-hub'},{hash:'#downloads'},{search:'?hub=1',hash:''}])assert.equal(context.route(location),'hub');
 assert.equal(context.route({search:'?capacity=1'}),'capacity');
 assert.equal(context.route({hash:'#verification'}),'verification');
 assert.equal(context.route({hash:'#promotions'}),'promotions');
 assert.equal(context.route({hash:'#unknown'}),'overview');
 assert.match(source,/currentPage=portalPageFromLocation\(location\)/);
 assert.match(source,/encodeURIComponent\(currentPage==='hub'\?'\/organiser\?hub=1':'\/organiser'\)/);
});
