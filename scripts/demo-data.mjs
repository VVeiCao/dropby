// Prints SQL with made-up visits, for trying the dashboard locally:
//   node scripts/demo-data.mjs > demo.sql && npx wrangler d1 execute DB --local --file demo.sql
const P = [["US","California","San Francisco",37.77,-122.42,9],["US","New York","New York",40.71,-74.01,6],["US","Washington","Seattle",47.61,-122.33,4],["CN","Shanghai","Shanghai",31.22,121.46,6],["CN","Beijing","Beijing",39.91,116.4,5],["DE","Bavaria","Munich",48.14,11.58,3],["GB","England","London",51.51,-0.13,4],["JP","Tokyo","Tokyo",35.69,139.69,3],["CA","Ontario","Toronto",43.7,-79.42,2],["IN","Karnataka","Bengaluru",12.97,77.59,2],["BR","São Paulo","São Paulo",-23.55,-46.64,1],["AU","New South Wales","Sydney",-33.87,151.21,1],["SG","","Singapore",1.29,103.85,2]];
const S = [["google.com",8],["",6],["github.com",4],["t.co",4],["scholar.google.com",3],["huggingface.co",1]];
const G = ["/","/","/","/publications/","/blog/hello/"];
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (a) => { let r = rnd() * a.reduce((s, x) => s + x.at(-1), 0); return a.find((x) => (r -= x.at(-1)) < 0) ?? a[0]; };
const q = (v) => (typeof v === "number" ? v : `'${String(v).replace(/'/g, "''")}'`), now = Math.floor(Date.now() / 1000), ts = [];
for (let d = 0; d < 45; d++) for (let i = 0, n = 12 + rnd() * 25; i < n; i++) ts.push(now - Math.floor((d + rnd()) * 86400));
for (const t of ts.sort((a, b) => a - b)) {
  const [c, r, city, lat, lon] = pick(P), [s] = pick(S), v = 1 + Math.floor(rnd() * rnd() * 5);
  console.log(`INSERT INTO visits (ts,last,visitor,host,path,source,country,region,city,lat,lon,views) VALUES (${[t, t, "demo", "me.github.io", G[Math.floor(rnd() * G.length)], s, c, r, city, lat, lon, v].map(q).join(",")});`);
  console.log(`INSERT INTO places VALUES (${[c, r, city, lat, lon].map(q).join(",")},1) ON CONFLICT DO UPDATE SET n=n+1;`);
}
