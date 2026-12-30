# Address points

`playground/zones.html?addresses=Sant%20Francesc%206-B` opens the numbers layer. Search for a street, number or postcode. Select a result to see a copyable ID, coordinates and postcode. Postcodes refer to individual address points. No postal boundary polygons are inferred.

```js
import { loadAddresses } from './src/city/addresses.js';
const addresses = await loadAddresses();
const door = addresses.byId('tgn:2670:-7320:-2877');
const matches = addresses.search('Sant Francesc 6B', '43003');
const nearest = addresses.nearest(-73, -29, 10); // undefined beyond the radius in metres
```

`public/city/addresses.json` is generated with `python3 scripts/city/addresses.py`. `--refresh` replaces the cache in `local/addresses` from [Ajuntament de Tarragona, Geoportal, Portals](https://geoportal.tarragona.cat/server/rest/services/Hosted/portals/FeatureServer/0). The export is paginated and clipped in ETRS89 / UTM 31N. Preserve text labels, ranges and separate points with identical addresses. The ID combines municipal street ID and centimetre coordinates and will change if the point moves. Store the street, label and postcode alongside it for migration. Search returns a list; do not silently resolve ambiguous destinations.

`houseCandidate` is a tentative match to an existing Catastro building within 1.5 m where the next footprint is over 75 cm farther away. No index entry implies an accessible door, exact façade or valid navigation endpoint. Snap mission targets to walkable ground separately. The index loads on demand. Check with `node scripts/checks/addresses_check.mjs` while the development server is running.
