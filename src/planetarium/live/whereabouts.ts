import { TURNS } from '../sky/coasts';
import type { Ground } from '../sky/heaven';

/** What people call the parts of the world, so that somebody can say what the space station is above. Large ones are in here more than once. */
const LAND: [string, number, number][] = [
  ['Portugal', 39.6, -8.2], ['Spain', 40.2, -3.6], ['France', 46.7, 2.4], ['Italy', 42.8, 12.6], ['Germany', 51, 10.2], ['the United Kingdom', 53, -1.6], ['Ireland', 53.3, -8], ['Poland', 52, 19.4], ['Ukraine', 49, 31.4], ['Romania', 45.8, 25], ['Greece', 39.4, 22.2], ['Turkey', 39, 35.4], ['Scandinavia', 62, 14], ['Finland', 63, 26.5], ['Iceland', 65, -18.6], ['the Balkans', 44, 19.5], ['Austria', 47.5, 14], ['Belarus', 53.5, 28], ['the Baltic states', 57, 25],
  ['western Russia', 56, 42], ['the Urals', 58, 59], ['Siberia', 60, 78], ['Siberia', 62, 100], ['Siberia', 65, 125], ['the far east of Russia', 64, 155], ['the far east of Russia', 50, 134], ['Kazakhstan', 48.5, 67], ['Uzbekistan', 41.5, 63.5], ['Turkmenistan', 39, 59.5], ['Mongolia', 46.8, 103], ['Iran', 32.6, 54.3], ['Iraq', 33, 43.7], ['Syria', 35, 38.5], ['Saudi Arabia', 24, 45], ['Yemen', 15.6, 47.6], ['Oman', 21, 56.5], ['the Emirates', 24, 54], ['Afghanistan', 33.8, 66], ['Pakistan', 30, 69.4], ['Israel and Jordan', 31.3, 35.8],
  ['northern India', 27, 78], ['India', 21, 78.6], ['southern India', 13.5, 77.5], ['Sri Lanka', 7.6, 80.7], ['Bangladesh', 24, 90], ['Nepal', 28.3, 84], ['Tibet', 31.6, 88], ['western China', 40, 85], ['China', 35, 103], ['eastern China', 32, 116], ['north-eastern China', 45, 126], ['Korea', 37, 127.7], ['Japan', 36.3, 138.4], ['Taiwan', 23.7, 121], ['Myanmar', 21, 96], ['Thailand', 15.4, 101], ['Vietnam', 16.5, 107.4], ['Cambodia', 12.6, 105], ['Malaysia', 4, 102], ['Sumatra', -0.6, 101.5], ['Java', -7.2, 110], ['Borneo', 0.6, 114], ['Sulawesi', -2, 121], ['New Guinea', -5.5, 142], ['the Philippines', 13, 122.5],
  ['western Australia', -25.5, 121.5], ['northern Australia', -17, 133], ['central Australia', -26, 134], ['Queensland', -22.5, 145], ['southern Australia', -33.5, 145], ['Tasmania', -42, 146.6], ['New Zealand', -42, 172.5],
  ['Morocco', 31.6, -6.4], ['Algeria', 28, 2.6], ['Tunisia', 34, 9.5], ['Libya', 27, 17.5], ['Egypt', 26.6, 29.8], ['Sudan', 15.6, 30], ['South Sudan', 7.4, 30.3], ['Ethiopia', 8.6, 39.5], ['Somalia', 5.6, 46], ['Kenya', 0.4, 37.9], ['Tanzania', -6.3, 34.8], ['Uganda', 1.4, 32.4], ['Mauritania', 20.3, -10.3], ['the Western Sahara', 24.5, -13.5], ['Senegal', 14.4, -14.5], ['Guinea', 10.5, -10.9], ['the Ivory Coast', 7.6, -5.6], ['Ghana', 7.9, -1.2], ['Burkina Faso', 12.3, -1.8], ['Mali', 17.6, -4], ['Niger', 17.6, 8], ['Nigeria', 9.6, 8], ['Chad', 15.4, 18.7], ['Cameroon', 5.7, 12.7], ['the Central African Republic', 6.6, 20.9], ['Gabon', -0.6, 11.8], ['the Congo', -2.9, 23.6], ['Angola', -12.3, 17.5], ['Zambia', -13.5, 27.8], ['Zimbabwe', -19, 29.9], ['Mozambique', -17.3, 35.5], ['Malawi', -13.2, 34.3], ['Botswana', -22.2, 23.8], ['Namibia', -22.1, 17.2], ['South Africa', -30.4, 24], ['Madagascar', -19.4, 46.7],
  ['Alaska', 64.5, -152], ['western Canada', 57, -120], ['Canada', 58, -100], ['Quebec', 52, -72], ['Ontario', 50, -86], ['Newfoundland', 53, -60], ['northern Canada', 70, -100], ['Greenland', 73, -41], ['the western United States', 40, -117], ['the Rocky Mountains', 42.5, -108], ['the Midwest', 41.5, -94], ['Texas', 31.6, -99], ['the southern United States', 33.6, -87.5], ['Florida', 28, -81.6], ['the east coast of the United States', 40, -76.5], ['Mexico', 24, -102.5], ['southern Mexico', 17.4, -95], ['Central America', 13.6, -86], ['Cuba', 21.7, -79], ['Haiti and the Dominican Republic', 18.9, -71],
  ['Colombia', 4, -73], ['Venezuela', 7, -65.5], ['Guyana', 4.6, -58], ['Ecuador', -1.4, -78.4], ['Peru', -9.4, -75], ['Bolivia', -16.7, -64.7], ['the Amazon', -4.5, -62], ['northern Brazil', -5, -51], ['Brazil', -12, -47], ['the north-east of Brazil', -8, -39], ['southern Brazil', -23.6, -50.5], ['Paraguay', -23.3, -58.4], ['Uruguay', -32.8, -56], ['northern Argentina', -28, -63.5], ['Argentina', -36, -65], ['Patagonia', -45, -69.6], ['Chile', -30, -70.8], ['Antarctica', -80, 0], ['Antarctica', -75, 90], ['Antarctica', -77, -100], ['Antarctica', -75, 150],
];
const SEA: [string, number, number][] = [
  ['the North Atlantic', 45, -38], ['the North Atlantic', 32, -50], ['the North Atlantic', 55, -28], ['the Atlantic, off Portugal', 39, -14], ['the Atlantic, near the Azores', 38, -28], ['the Atlantic, near Madeira', 32.5, -18], ['the Atlantic', 18, -38], ['the Atlantic', 6, -30], ['the Gulf of Guinea', 0, 3], ['the South Atlantic', -14, -16], ['the South Atlantic', -30, -18], ['the South Atlantic', -45, -32], ['the Southern Ocean', -57, 0], ['the Southern Ocean', -57, 60], ['the Southern Ocean', -57, 120], ['the Southern Ocean', -57, 180], ['the Southern Ocean', -57, -120], ['the Southern Ocean', -58, -62],
  ['the Mediterranean', 38.4, 5.5], ['the Mediterranean', 34.5, 18], ['the Mediterranean', 34, 28], ['the Black Sea', 43.3, 34.5], ['the Caspian Sea', 41.5, 51], ['the Red Sea', 20.5, 38.5], ['the Persian Gulf', 26.8, 51.5], ['the North Sea', 56, 3.5], ['the Baltic Sea', 57.5, 19.5], ['the Bay of Biscay', 45.5, -5.5], ['the Norwegian Sea', 67, 2], ['the Arctic Ocean', 82, 0], ['the Arctic Ocean', 78, 160], ['the Arctic Ocean', 78, -150], ['the Barents Sea', 74, 40], ['Hudson Bay', 60, -86], ['the Labrador Sea', 57, -52],
  ['the Gulf of Mexico', 25, -90], ['the Caribbean', 15, -75], ['the Arabian Sea', 14, 64], ['the Bay of Bengal', 14, 88.5], ['the Indian Ocean', -4, 76], ['the Indian Ocean', -20, 78], ['the Indian Ocean', -35, 90], ['the Indian Ocean', -36, 56], ['the Indian Ocean', -14, 56], ['the Indian Ocean', -16, 104], ['the Mozambique Channel', -19, 41], ['the South China Sea', 13, 114], ['the Java Sea', -5, 111], ['the East China Sea', 29, 125], ['the Sea of Japan', 40, 135], ['the Sea of Okhotsk', 54, 149], ['the Bering Sea', 58, -178], ['the Philippine Sea', 19, 132], ['the Coral Sea', -17, 154], ['the Tasman Sea', -39, 160], ['the Timor Sea', -10.5, 127], ['the Great Australian Bight', -36, 130],
  ['the North Pacific', 42, 170], ['the North Pacific', 42, -155], ['the North Pacific', 30, 160], ['the North Pacific', 28, -135], ['the Pacific, near Hawaii', 20, -157], ['the Pacific', 10, 165], ['the Pacific', 6, -130], ['the Pacific', 8, -105], ['the Pacific', 0, -165], ['the South Pacific', -18, -172], ['the South Pacific', -18, -140], ['the South Pacific', -20, -100], ['the South Pacific', -38, -160], ['the South Pacific', -40, -110], ['the South Pacific', -34, -84], ['the South Pacific', -10, -90], ['the Pacific, near the Galapagos', -1, -91], ['the Pacific', 24, -115],
];
const RAD = Math.PI / 180;

/** Whether a place is on land: whoever walks east from there crosses a coast an odd number of times. */
export function onLand({ lat, lon }: Ground, coasts: readonly (readonly (readonly [lon: number, lat: number])[])[]): boolean {
  let inside = false;
  for (const line of coasts)
    for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
      const [[x, y], [u, v]] = [line[i]!, line[j]!];
      if (y > lat === v > lat) continue;
      const coast = ((u - x) * (lat - y)) / (v - y) + x;
      for (const turn of TURNS) if (lon < coast + turn) inside = !inside;
    }
  return inside;
}

/** What people call it. */
export function whereabouts(at: Ground, coasts: Parameters<typeof onLand>[1]): string {
  let [best, name] = [-2, ''];
  const [s, c] = [Math.sin(at.lat * RAD), Math.cos(at.lat * RAD)];
  for (const [it, lat, lon] of onLand(at, coasts) ? LAND : SEA) {
    const near = s * Math.sin(lat * RAD) + c * Math.cos(lat * RAD) * Math.cos((lon - at.lon) * RAD);
    if (near > best) [best, name] = [near, it];
  }
  return name;
}
