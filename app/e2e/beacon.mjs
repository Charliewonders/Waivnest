/** Stands in for the public random numbers, because the tests must not depend on another service. Start it on port 3999 and set BEACON_TEST_HOST for the site. */
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
const START = 1_692_803_367;
createServer((req, res) => {
  const round = Number(req.url.split('/').pop());
  if (!(Date.now() / 1000 >= START + (round - 1) * 3)) return res.writeHead(425).end();
  const signature = createHash('sha384').update(`round ${round}`).digest();
  res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ round, randomness: createHash('sha256').update(signature).digest('hex'), signature: signature.toString('hex') }));
}).listen(3999);
