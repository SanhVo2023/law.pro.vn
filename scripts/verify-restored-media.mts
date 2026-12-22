import assert from 'node:assert/strict'
import { r2UrlForFilename, legacyMediaKey } from '../src/lib/r2-media-map.js'

const filename='home-hero-feature-realistic.webp'
assert.equal(legacyMediaKey(filename),'legacy-display/'+filename)
assert.equal(r2UrlForFilename(filename),'http://localhost:8881/api/legacy-media/'+filename)
for(const bad of [undefined, null, {}, '../secret', 'a/b.webp', 'a\\b.webp', 'unknown.webp', '__proto__', 'constructor']){
  assert.equal(legacyMediaKey(bad),null)
  assert.equal(r2UrlForFilename(bad),null)
}
console.log('PASS: restored aliases use the configured site and only registered filenames can become R2 keys')
