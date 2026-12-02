import { LEAFLET_JS, LEAFLET_CSS } from './leafletAssets';

export type MapMarker = {
  id: number;
  lat: number;
  lon: number;
  name: string;
  color: string;
  glyph: string; // emoji del tipo de marcador
};

export function buildMapHtml(markers: MapMarker[]): string {
  const data = JSON.stringify(markers).replace(/</g, '\\u003c');
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<style>${LEAFLET_CSS}
html,body,#map{height:100%;margin:0;padding:0;background:#E8F1F7}
.pin{width:36px;height:36px;border-radius:18px;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;font-size:18px;line-height:1}
</style></head><body><div id="map"></div>
<script>${LEAFLET_JS}</script>
<script>
var markers = ${data};
var map = L.map('map', { zoomControl: true });
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
var bounds = [];
markers.forEach(function (m) {
  var icon = L.divIcon({ className: '', html: '<div class="pin" style="background:' + m.color + '">' + m.glyph + '</div>', iconSize: [36, 36], iconAnchor: [18, 18] });
  var mk = L.marker([m.lat, m.lon], { icon: icon }).addTo(map);
  mk.on('click', function () { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'select', id: m.id })); });
  bounds.push([m.lat, m.lon]);
});
if (bounds.length > 1) { map.fitBounds(bounds, { padding: [50, 50] }); }
else if (bounds.length === 1) { map.setView(bounds[0], 15); }
else { map.setView([30, 0], 2); }
map.on('click', function () { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'clear' })); });
var userMarker = null;
window.setUser = function (lat, lon) {
  if (userMarker) { map.removeLayer(userMarker); }
  userMarker = L.circleMarker([lat, lon], { radius: 9, color: '#ffffff', weight: 3, fillColor: '#1E88E5', fillOpacity: 1 }).addTo(map);
  map.setView([lat, lon], Math.max(map.getZoom(), 14));
};
</script></body></html>`;
}
