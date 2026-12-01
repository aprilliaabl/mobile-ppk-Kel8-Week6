import type { Laboratorium } from './types';

/** JSON aman untuk disisipkan ke dalam tag <script> HTML. */
export const amanUntukScript = (v: unknown): string =>
  JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

/**
 * Base URL dan User-Agent eksplisit untuk Android/iOS WebView (EAS Build).
 * Tanpa baseUrl (about:blank), server tile OpenStreetMap menolak permintaan (HTTP 403)
 * karena tidak ada header Referer dan User-Agent WebView diblokir.
 */
export const MAP_WEBVIEW_BASE_URL = 'https://presensi-praktikum-ppk.app/';
export const MAP_WEBVIEW_USER_AGENT =
  'PresensiPraktikumPPK/1.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';

/**
 * Bagian head & helper Leaflet bersama:
 * - Memuat Leaflet CSS/JS dari jsDelivr dengan fallback otomatis ke unpkg.
 * - Memuat tile peta 100% GRATIS tanpa API key:
 *   1) OpenStreetMap Standard (tile.openstreetmap.org)
 *   2) Esri World Street Map (fallback anti-blokir untuk Android WebView/iframe)
 *   3) OpenStreetMap Humanitarian (tile.openstreetmap.fr/hot)
 * - Menyediakan ikon SVG inline: Lab (Biru #208AEF) dan Pengguna (Merah #EF4444) dengan animasi pulse.
 */
function buildLeafletHeadAndHelpers(): string {
  return `
<meta charset="utf-8" />
<meta name="referrer" content="no-referrer-when-downgrade" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css" onerror="this.onerror=null;this.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';" />
<style>
  html, body, #map { margin:0; padding:0; height:100%; width:100%; background:#0F172A; }
  .leaflet-container { font-family: system-ui, -apple-system, sans-serif; background:#0F172A; }
  .custom-popup { font-family: system-ui, -apple-system, sans-serif; font-size: 13px; line-height: 1.45; }
  .custom-popup b { color: #0284C7; font-size: 14px; }
  .radius-tag { display: inline-block; background: #DBEAFE; color: #1D4ED8; padding: 2px 7px; border-radius: 5px; font-weight: 700; margin-top: 4px; font-size: 11px; }
  .user-pin-wrap { position: relative; width: 26px; height: 26px; display: flex; align-items: center; justify-content: center; }
  .user-pin-pulse {
    position: absolute;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: rgba(239, 68, 68, 0.35);
    animation: pulseRed 1.8s ease-out infinite;
  }
  .user-pin-core {
    position: relative;
    width: 15px;
    height: 15px;
    border-radius: 50%;
    background: #EF4444;
    border: 3px solid #FFFFFF;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.45);
  }
  @keyframes pulseRed {
    0% { transform: scale(0.75); opacity: 0.9; }
    70% { transform: scale(1.65); opacity: 0; }
    100% { transform: scale(1.65); opacity: 0; }
  }
  .lab-pin-wrap { background: transparent; border: none; }
  .lab-marker-box {
    display: flex;
    flex-direction: column;
    align-items: center;
    transform: translate(-50%, 0);
    pointer-events: auto;
    position: relative;
  }
  .lab-pin-svg {
    filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.5));
    transition: transform 0.15s ease;
  }
  .lab-pin-svg-active {
    filter: drop-shadow(0 0 8px rgba(32, 138, 239, 0.9));
    transform: scale(1.08);
  }
  .lab-selected-ring {
    position: absolute;
    top: -4px;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: rgba(32, 138, 239, 0.28);
    border: 2px solid rgba(147, 197, 253, 0.85);
    pointer-events: none;
  }
  .lab-label {
    margin-top: 2px;
    padding: 2px 7px;
    border-radius: 999px;
    white-space: nowrap;
    font-size: 10px;
    font-weight: 700;
    background: rgba(15, 23, 42, 0.9);
    color: #E2E8F0;
    border: 1px solid rgba(56, 189, 248, 0.7);
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.45);
  }
  .lab-label-active {
    background: #208AEF;
    color: #FFFFFF;
    border: 1.5px solid #FFFFFF;
    font-size: 11px;
    font-weight: 800;
    padding: 3px 9px;
    box-shadow: 0 3px 10px rgba(32, 138, 239, 0.7);
    transform: scale(1.06);
  }
</style>
<script>
  function kirimPesan(obj) {
    var payload = typeof obj === 'string' ? obj : JSON.stringify(obj);
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      window.ReactNativeWebView.postMessage(payload);
    } else if (window.parent && window.parent !== window) {
      window.parent.postMessage(payload, '*');
    }
  }

  function escHtml(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return '&#' + c.charCodeAt(0) + ';';
    });
  }

  function muatLeaflet(onSiap) {
    if (typeof window.L !== 'undefined') { onSiap(); return; }
    var sumber = [
      'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js',
      'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    ];
    function coba(idx) {
      if (idx >= sumber.length) {
        kirimPesan({ type: 'status', status: 'gagal' });
        return;
      }
      var s = document.createElement('script');
      s.src = sumber[idx];
      s.async = true;
      s.onload = function () {
        if (typeof window.L !== 'undefined') onSiap();
        else coba(idx + 1);
      };
      s.onerror = function () { coba(idx + 1); };
      document.head.appendChild(s);
    }
    coba(0);
  }

  function pasangTileOSM(map) {
    var providers = [
      {
        url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        opts: { maxNativeZoom: 19, maxZoom: 21, attribution: '&copy; OpenStreetMap contributors' }
      },
      {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        opts: { maxNativeZoom: 19, maxZoom: 21, attribution: 'Tiles &copy; Esri' }
      },
      {
        url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
        opts: { subdomains: 'abc', maxNativeZoom: 19, maxZoom: 21, attribution: '&copy; OpenStreetMap contributors, HOT' }
      }
    ];
    var idx = 0;
    var activeLayer = null;
    var loadedAny = false;

    function pakai(i) {
      if (activeLayer) {
        map.removeLayer(activeLayer);
        activeLayer = null;
      }
      if (i >= providers.length) {
        if (!loadedAny) kirimPesan({ type: 'status', status: 'gagal' });
        return;
      }
      var errCount = 0;
      var p = providers[i];
      activeLayer = L.tileLayer(p.url, p.opts);
      activeLayer.on('tileload', function () {
        loadedAny = true;
        kirimPesan({ type: 'status', status: 'ok' });
      });
      activeLayer.on('tileerror', function () {
        errCount++;
        if (!loadedAny && errCount >= 3) {
          idx = i + 1;
          pakai(idx);
        }
      });
      activeLayer.addTo(map);
    }
    pakai(0);
  }

  function buatIkonLabBiru(terpilih, label) {
    var size = terpilih ? 38 : 28;
    var stroke = terpilih ? '#FFFFFF' : '#E0F2FE';
    var ring = terpilih ? '<div class="lab-selected-ring"></div>' : '';
    var svg = '<svg class="lab-pin-svg ' + (terpilih ? 'lab-pin-svg-active' : '') + '" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">'
      + '<path d="M12 2C7.86 2 4.5 5.36 4.5 9.5c0 5.25 7.5 12.5 7.5 12.5s7.5-7.25 7.5-12.5C19.5 5.36 16.14 2 12 2z" fill="#208AEF" stroke="' + stroke + '" stroke-width="2"/>'
      + '<circle cx="12" cy="9.5" r="3.2" fill="#FFFFFF"/>'
      + '</svg>';
    var labelHtml = label
      ? '<div class="lab-label ' + (terpilih ? 'lab-label-active' : '') + '">' + escHtml(label) + '</div>'
      : '';
    return L.divIcon({
      className: 'lab-pin-wrap',
      html: '<div class="lab-marker-box">' + ring + svg + labelHtml + '</div>',
      iconSize: [0, 0],
      iconAnchor: [0, size],
      popupAnchor: [0, -size + 4]
    });
  }

  function buatIkonUserMerah() {
    return L.divIcon({
      className: 'user-pin-wrap',
      html: '<div class="user-pin-pulse"></div><div class="user-pin-core"></div>',
      iconSize: [26, 26],
      iconAnchor: [13, 13],
      popupAnchor: [0, -12]
    });
  }
</script>
`;
}

/**
 * HTML Leaflet untuk Peta Laboratorium Interaktif (tab Peta Aslab, Asprak, Praktikan).
 * - Marker laboratorium berwarna BIRU (#208AEF).
 * - Marker pengguna berwarna MERAH (#EF4444) dengan animasi pulse dan update live tanpa reload.
 */
export function buatHtmlPetaLaboratorium(params: {
  labs: Laboratorium[];
  centerLat: number;
  centerLng: number;
  initialUserLat?: number | null;
  initialUserLng?: number | null;
  initialSelectedLabId?: string | null;
}): string {
  const data = amanUntukScript({
    labs: params.labs.map((l) => ({
      id: l.id,
      nama: l.nama,
      kode: l.kode,
      gedung: l.gedung,
      lantai: l.lantai ?? 1,
      latitude: l.latitude,
      longitude: l.longitude,
      radius: l.radius || 25,
      gracePeriodMinutes: l.gracePeriodMinutes ?? 15,
    })),
    centerLat: params.centerLat,
    centerLng: params.centerLng,
    userLat: params.initialUserLat ?? null,
    userLng: params.initialUserLng ?? null,
    selectedLabId: params.initialSelectedLabId ?? null,
  });

  return `<!DOCTYPE html>
<html>
<head>
${buildLeafletHeadAndHelpers()}
</head>
<body>
<div id="map"></div>
<script>
  var INIT = ${data};
  muatLeaflet(function () {
    var map = L.map('map', { zoomControl: false, attributionControl: true })
      .setView([INIT.centerLat, INIT.centerLng], 18);
    L.control.zoom({ position: 'topright' }).addTo(map);
    pasangTileOSM(map);

    var labMarkers = {};
    var labCircles = {};
    var labById = {};
    var labBounds = [];

    // Kelompokkan lab dengan koordinat identik (dibulatkan 5 desimal) dan beri offset ~5m agar pin & label tidak menumpuk.
    var groups = {};
    INIT.labs.forEach(function (lab) {
      if (typeof lab.latitude !== 'number' || typeof lab.longitude !== 'number') return;
      var key = lab.latitude.toFixed(5) + ',' + lab.longitude.toFixed(5);
      if (!groups[key]) groups[key] = [];
      groups[key].push(lab);
    });

    Object.keys(groups).forEach(function (key) {
      var list = groups[key];
      var n = list.length;
      list.forEach(function (lab, idx) {
        var lngOffset = n > 1 ? (idx - (n - 1) / 2) * 0.000045 : 0;
        var dispLat = lab.latitude;
        var dispLng = lab.longitude + lngOffset;
        var rad = lab.radius || 25;
        var isSelected = INIT.selectedLabId === lab.id;

        var circle = L.circle([dispLat, dispLng], {
          radius: rad,
          color: isSelected ? '#38BDF8' : '#208AEF',
          fillColor: '#38BDF8',
          fillOpacity: isSelected ? 0.36 : 0.16,
          weight: isSelected ? 3.5 : 2
        }).addTo(map);

        var marker = L.marker([dispLat, dispLng], {
          icon: buatIkonLabBiru(isSelected, lab.nama),
          zIndexOffset: isSelected ? 900 : 100
        }).addTo(map);

        marker.bindPopup(
          '<div class="custom-popup">'
          + '<b>' + escHtml(lab.nama) + '</b><br/>'
          + escHtml(lab.kode) + ' &bull; ' + escHtml(lab.gedung) + ' (Lt. ' + escHtml(lab.lantai) + ')<br/>'
          + '<span class="radius-tag">Radius Presensi: ' + rad + ' m &bull; Grace: ' + lab.gracePeriodMinutes + ' mnt</span>'
          + '</div>'
        );

        marker.on('click', function () {
          window.pilihLab(lab.id);
          kirimPesan({ type: 'selectLab', id: lab.id });
        });

        labMarkers[lab.id] = marker;
        labCircles[lab.id] = circle;
        labById[lab.id] = lab;
        labBounds.push([dispLat, dispLng]);
      });
    });

    var userMarker = null;
    var userLatLng = null;

    window.perbaruiPosisiUser = function (lat, lng, fokus) {
      if (typeof lat !== 'number' || typeof lng !== 'number') return;
      userLatLng = [lat, lng];
      if (!userMarker) {
        userMarker = L.marker(userLatLng, {
          icon: buatIkonUserMerah(),
          zIndexOffset: 1100
        }).addTo(map).bindPopup('<div class="custom-popup"><b style="color:#DC2626">Posisi Kamu Saat Ini</b><br/>' + lat.toFixed(6) + ', ' + lng.toFixed(6) + '</div>');
      } else {
        userMarker.setLatLng(userLatLng);
        userMarker.setPopupContent('<div class="custom-popup"><b style="color:#DC2626">Posisi Kamu Saat Ini</b><br/>' + lat.toFixed(6) + ', ' + lng.toFixed(6) + '</div>');
      }
      if (fokus) {
        map.setView(userLatLng, Math.max(map.getZoom(), 18), { animate: true });
        userMarker.openPopup();
      }
    };

    window.pilihLab = function (labId) {
      Object.keys(labMarkers).forEach(function (id) {
        var aktif = id === labId;
        var lab = labById[id];
        labMarkers[id].setIcon(buatIkonLabBiru(aktif, lab ? lab.nama : ''));
        labMarkers[id].setZIndexOffset(aktif ? 900 : 100);
        labCircles[id].setStyle({
          color: aktif ? '#38BDF8' : '#208AEF',
          fillOpacity: aktif ? 0.36 : 0.16,
          weight: aktif ? 3.5 : 2
        });
      });
      if (labId && labMarkers[labId]) {
        var ll = labMarkers[labId].getLatLng();
        map.setView(ll, Math.max(map.getZoom(), 19), { animate: true });
        labMarkers[labId].openPopup();
      }
    };

    window.fokusUser = function () {
      if (userLatLng) {
        map.setView(userLatLng, 19, { animate: true });
        if (userMarker) userMarker.openPopup();
      }
    };

    window.fokusSemua = function () {
      var pts = labBounds.slice();
      if (userLatLng) pts.push(userLatLng);
      if (pts.length > 1) {
        map.fitBounds(L.latLngBounds(pts), { padding: [32, 32], maxZoom: 19 });
      } else if (pts.length === 1) {
        map.setView(pts[0], 18);
      }
    };

    if (INIT.userLat !== null && INIT.userLng !== null) {
      window.perbaruiPosisiUser(INIT.userLat, INIT.userLng, false);
    }
    if (INIT.selectedLabId && labMarkers[INIT.selectedLabId]) {
      window.pilihLab(INIT.selectedLabId);
    } else if (labBounds.length > 1) {
      window.fokusSemua();
    }
    kirimPesan({ type: 'ready' });
  });
</script>
</body>
</html>`;
}

/**
 * HTML Leaflet untuk Peta Lokasi & Radius Presensi (Halaman Presensi Praktikan).
 * - Marker laboratorium berwarna BIRU (#208AEF).
 * - Marker pengguna berwarna MERAH (#EF4444) dengan animasi pulse.
 * - Lingkaran radius & garis jarak berwarna HIJAU jika di dalam radius, MERAH jika di luar radius.
 */
export function buatHtmlPetaLokasiPresensi(params: {
  lab: Laboratorium;
  initialUserLat?: number | null;
  initialUserLng?: number | null;
  initialDalamRadius?: boolean;
  initialJarakMeter?: number | null;
}): string {
  const data = amanUntukScript({
    lat: params.lab.latitude,
    lng: params.lab.longitude,
    radius: params.lab.radius || 25,
    nama: params.lab.nama,
    userLat: params.initialUserLat ?? null,
    userLng: params.initialUserLng ?? null,
    dalamRadius: Boolean(params.initialDalamRadius),
    jarakMeter: params.initialJarakMeter ?? null,
  });

  return `<!DOCTYPE html>
<html>
<head>
${buildLeafletHeadAndHelpers()}
</head>
<body>
<div id="map"></div>
<script>
  var D = ${data};
  muatLeaflet(function () {
    var map = L.map('map', { zoomControl: false, attributionControl: true }).setView([D.lat, D.lng], 18);
    L.control.zoom({ position: 'topright' }).addTo(map);
    pasangTileOSM(map);

    var HIJAU = '#10B981', MERAH = '#EF4444';
    var lingkaran = L.circle([D.lat, D.lng], {
      radius: D.radius,
      color: MERAH,
      fillColor: MERAH,
      fillOpacity: 0.18,
      weight: 2
    }).addTo(map);

    // Marker Lab (Biru)
    L.marker([D.lat, D.lng], { icon: buatIkonLabBiru(true, D.nama) })
      .addTo(map)
      .bindPopup('<div class="custom-popup"><b>' + escHtml(D.nama) + '</b><br/>Radius presensi: ' + D.radius + ' m</div>');

    var perangkat = null, garis = null;

    function warnaRadius(dalam) {
      var w = dalam ? HIJAU : MERAH;
      lingkaran.setStyle({ color: w, fillColor: w, fillOpacity: dalam ? 0.22 : 0.18 });
      return w;
    }

    // Marker Pengguna selalu berwarna MERAH (#EF4444) agar jelas berbeda dengan marker Lab (Biru).
    window.perbarui = function (lat, lng, dalam, jarak) {
      var wRadius = warnaRadius(dalam);
      var pertama = !perangkat;
      var popupHtml = '<div class="custom-popup"><b style="color:#DC2626">Posisi Kamu</b>'
        + (jarak !== null ? '<br/>Jarak ke lab: ' + jarak + ' m (' + (dalam ? 'Dalam radius' : 'Di luar radius') + ')' : '')
        + '</div>';
      if (!perangkat) {
        perangkat = L.marker([lat, lng], {
          icon: buatIkonUserMerah(),
          zIndexOffset: 1000
        }).addTo(map);
        garis = L.polyline([[lat, lng], [D.lat, D.lng]], {
          color: wRadius,
          weight: 3,
          dashArray: '6 6'
        }).addTo(map);
      } else {
        perangkat.setLatLng([lat, lng]);
        garis.setLatLngs([[lat, lng], [D.lat, D.lng]]).setStyle({ color: wRadius });
      }
      perangkat.bindPopup(popupHtml);
      if (pertama) {
        map.fitBounds(
          L.latLngBounds([[lat, lng], [D.lat, D.lng]]).extend(lingkaran.getBounds()),
          { padding: [26, 26], maxZoom: 19 }
        );
      }
    };

    window.hapusPerangkat = function () {
      if (perangkat) { map.removeLayer(perangkat); perangkat = null; }
      if (garis) { map.removeLayer(garis); garis = null; }
      warnaRadius(false);
    };

    window.fokusLab = function () {
      map.fitBounds(lingkaran.getBounds(), { padding: [24, 24], maxZoom: 19 });
    };

    window.fokusPerangkat = function () {
      if (perangkat) {
        map.setView(perangkat.getLatLng(), 19, { animate: true });
        perangkat.openPopup();
      }
    };

    if (D.userLat !== null && D.userLng !== null) {
      window.perbarui(D.userLat, D.userLng, D.dalamRadius, D.jarakMeter);
    }
    kirimPesan({ type: 'ready' });
  });
</script>
</body>
</html>`;
}

/**
 * HTML Leaflet untuk pemilih titik koordinat laboratorium (Aslab: mode Input Manual / Lab Lainnya).
 * - Ketuk peta atau geser (drag) pin biru untuk memilih latitude & longitude.
 * - Mendukung sinkronisasi dua arah dengan React Native WebView dan Web iframe.
 */
export function buatHtmlPetaPilihLokasi(params: {
  initialLat: number;
  initialLng: number;
  initialRadius?: number;
  label?: string;
}): string {
  const data = amanUntukScript({
    lat: params.initialLat,
    lng: params.initialLng,
    radius: params.initialRadius || 25,
    label: params.label || 'Titik Lab',
  });

  return `<!DOCTYPE html>
<html>
<head>
${buildLeafletHeadAndHelpers()}
</head>
<body>
<div id="map"></div>
<script>
  var D = ${data};
  muatLeaflet(function () {
    var map = L.map('map', { zoomControl: false, attributionControl: true })
      .setView([D.lat, D.lng], 18);
    L.control.zoom({ position: 'topright' }).addTo(map);
    pasangTileOSM(map);

    var currentLabel = D.label || 'Titik Lab';
    var lingkaran = L.circle([D.lat, D.lng], {
      radius: D.radius,
      color: '#208AEF',
      fillColor: '#38BDF8',
      fillOpacity: 0.22,
      weight: 2
    }).addTo(map);

    var marker = L.marker([D.lat, D.lng], {
      icon: buatIkonLabBiru(true, currentLabel),
      draggable: true,
      zIndexOffset: 900
    }).addTo(map);

    var userMarker = null;

    function pindahPin(lat, lng, kirim) {
      marker.setLatLng([lat, lng]);
      lingkaran.setLatLng([lat, lng]);
      if (kirim) {
        kirimPesan({
          type: 'pickCoord',
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6))
        });
      }
    }

    map.on('click', function (ev) {
      pindahPin(ev.latlng.lat, ev.latlng.lng, true);
    });

    marker.on('dragend', function () {
      var ll = marker.getLatLng();
      pindahPin(ll.lat, ll.lng, true);
    });

    window.setTitikPilihan = function (lat, lng, radius, label, fokus) {
      if (typeof lat !== 'number' || typeof lng !== 'number') return;
      var nextLabel = label || 'Titik Lab';
      if (nextLabel !== currentLabel) {
        currentLabel = nextLabel;
        marker.setIcon(buatIkonLabBiru(true, currentLabel));
      }
      if (typeof radius === 'number' && radius > 0) {
        lingkaran.setRadius(radius);
      }
      pindahPin(lat, lng, false);
      if (fokus) {
        map.setView([lat, lng], Math.max(map.getZoom(), 18), { animate: true });
      }
    };

    window.setPosisiUser = function (lat, lng) {
      if (typeof lat !== 'number' || typeof lng !== 'number') return;
      if (!userMarker) {
        userMarker = L.marker([lat, lng], {
          icon: buatIkonUserMerah(),
          zIndexOffset: 1100
        }).addTo(map).bindPopup('<div class="custom-popup"><b style="color:#DC2626">Posisi Kamu</b></div>');
      } else {
        userMarker.setLatLng([lat, lng]);
      }
    };

    window.addEventListener('message', function (ev) {
      try {
        var m = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        if (!m || !m.type) return;
        if (m.type === 'setTitik') window.setTitikPilihan(m.lat, m.lng, m.radius, m.label, !!m.fokus);
        else if (m.type === 'setUser') window.setPosisiUser(m.lat, m.lng);
      } catch (_) {}
    });

    kirimPesan({ type: 'ready' });
  });
</script>
</body>
</html>`;
}
