// Lazy mission destinations in game metres. One street label can have several entrances.
export const addressLabel = a => `${a.street} ${a.number} · ${a.postcode}`;
const plain = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ')
  .replace(/\b(de|del|la|els|les|el|dels)\b|\b[dl](?= +[a-z])/g,' ').trim().replace(/ +/g,' ');

export function addressIndex(records) {
  const ids = new Map(records.map(r=>[r.id,r]));
  const rows = records.map(r=>({r, road:plain(r.street), number:plain(r.number)}));
  function search(query, postcode='', limit=25) {
    const terms = plain(query.replace(/(\d)([a-z])/gi,'$1 $2')).split(' ').filter(Boolean);
    const label = terms.filter(q=>!/^43\d{3}$/.test(q)).join(' ');
    const found = [];
    for (const {r,road,number} of rows) {
      if (postcode && r.postcode!==postcode) continue;
      const words = `${road} ${number} ${r.postcode}`;
      if (!terms.every(q=>/^\d+$/.test(q) || q.length===1 ? words.split(' ').includes(q) : words.includes(q))) continue;
      const exact = label.endsWith(' '+number) || label===number;
      found.push({r,exact});
    }
    return found.sort((a,b)=>Number(b.exact)-Number(a.exact) || a.r.street.localeCompare(b.r.street,'ca') ||
      a.r.number.localeCompare(b.r.number,'ca',{numeric:true})).slice(0,limit).map(x=>x.r);
  }
  function nearest(x,z,maxMetres=25) {
    let best, d2 = maxMetres**2;
    for (const r of records) {
      const d = (r.p[0]-x)**2+(r.p[1]-z)**2;
      if (d<=d2) { d2=d; best=r; }
    }
    return best;
  }
  return { records, byId:id=>ids.get(id), search, nearest };
}

export async function loadAddresses() {
  const response = await fetch(`${import.meta.env.BASE_URL}city/addresses.json`);
  if (!response.ok) throw Error(`addresses: ${response.status}`);
  return addressIndex(await response.json());
}
