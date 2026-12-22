import { useOutletContext } from 'react-router-dom';
import type { VisaOutletContext } from '../core/layout/AppLayout';
import React, { useEffect, useMemo, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import {
  MapPin,
  Maximize2,
  Minimize2,
  Search,
  ExternalLink,
  X,
} from 'lucide-react';

type ClusterId =
  | 'cluster-1'
  | 'cluster-2'
  | 'cluster-3'
  | 'cluster-4'
  | 'cluster-5'
  | 'cluster-6'
  | 'cluster-7'
  | 'cluster-8';

type Station = {
  id: string;
  name: string;
  cluster: ClusterId;
  mapsUrl?: string;
  // Add verified latitude/longitude when available. Do not estimate coordinates.
  lat: number | null;
  lng: number | null;
};


const STATIONS: Station[] = [
  // =========================
  // CLUSTER 1
  // =========================
  { id: 'igpit', name: 'VELOX ENERGY IGPIT', cluster: 'cluster-1', mapsUrl: 'https://maps.app.goo.gl/cwnfj2wwQ8EXx5n68', lat: 8.506877699515028, lng: 124.5906515238733 },
  { id: 'alubijid', name: 'VELOX ENERGY ALUBIJID', cluster: 'cluster-1', mapsUrl: 'https://maps.app.goo.gl/Fqqz2yEN4BVUmUJc6', lat: 8.57220893606694, lng: 124.47007331542461 },
  { id: 'naawan', name: 'VELOX ENERGY NAAWAN', cluster: 'cluster-1', mapsUrl: 'https://maps.app.goo.gl/3LK1Zop5cehdfLkM8', lat: 8.429187500592299, lng: 124.29001250565986 },
  { id: 'iponan', name: 'IPONAN - DEALER', cluster: 'cluster-1', mapsUrl: 'https://maps.app.goo.gl/z47tzPKNy2aYMWmm9', lat: 8.499374935490348, lng: 124.59859161493388 },
  { id: 'barra', name: 'BARRA - DEALER', cluster: 'cluster-1', mapsUrl: 'https://maps.app.goo.gl/rc1f8wChaCWNtQkW6', lat: 8.515507906021398, lng: 124.60654542883903 },
  { id: 'bulua', name: 'BULUA - DEALER', cluster: 'cluster-1', mapsUrl: 'https://maps.app.goo.gl/Cm7GgBTKfpxexZMp6', lat: 8.504038303361066, lng: 124.60719822884195 },
  { id: 'laguindingan', name: 'VELOX ENERGY LAGUINDINGAN', cluster: 'cluster-1', mapsUrl: 'https://maps.app.goo.gl/BpbnG59U7T8urmzt6', lat: 8.573697419225027, lng: 124.44079104231844 },
  { id: 'molugan', name: 'VELOX ENERGY MOLUGAN', cluster: 'cluster-1', mapsUrl: 'https://maps.app.goo.gl/jt8n2iSL7ENihgq79', lat: 8.536665614539606, lng: 124.56568750000424 },

  // =========================
  // CLUSTER 2
  // =========================
  { id: 'osmena-ext', name: 'VELOX ENERGY OSMENA EXT', cluster: 'cluster-2', mapsUrl: 'https://maps.app.goo.gl/ZK97tUP86YwrKqtLA', lat: 8.489850087572925, lng: 124.65441271537438 },
  { id: 'masterson', name: 'VELOX ENERGY MASTERSON (UPPER BALULANG)', cluster: 'cluster-2', mapsUrl: 'https://maps.app.goo.gl/XfTEdSi346a6HfY98', lat: 8.438366278608829, lng: 124.62057062452705 },
  { id: 'macanhan', name: 'VELOX ENERGY MACANHAN', cluster: 'cluster-2', mapsUrl: 'https://maps.app.goo.gl/HfidMrCXcCWx1F126', lat: 8.467957160357171, lng: 124.6329048576828 },
  { id: 'lumbia', name: 'VELOX ENERGY LUMBIA', cluster: 'cluster-2', mapsUrl: 'https://maps.app.goo.gl/P9SUEQQUqhpUNZKBA', lat: 8.401095953349918, lng: 124.59403948603321 },
  { id: 'agusan-2', name: 'VELOX ENERGY AGUSAN 2', cluster: 'cluster-2', mapsUrl: 'https://maps.app.goo.gl/LXJCUBVgCbwhs3yh8', lat: 8.492966362227106, lng: 124.74331250000202 },
  { id: 'jr-borja-ext', name: 'VELOX ENERGY JR BORJA EXT', cluster: 'cluster-2', mapsUrl: 'https://maps.app.goo.gl/6GCxH4uWJwkHaSbV7', lat: 8.47246472914565, lng: 124.67933154990614 },
  { id: 'pagatpat', name: 'VELOX ENERGY PAGATPAT', cluster: 'cluster-2', mapsUrl: 'https://maps.app.goo.gl/mKc33MdnrvjdA6Rj6', lat: 8.44773119275565, lng:  124.58153418651725 },
  { id: 'agusan-1', name: 'VELOX ENERGY AGUSAN 1', cluster: 'cluster-2', mapsUrl: 'https://maps.app.goo.gl/YKkNVnyk2M6tzx9m6', lat: 8.493545139639641, lng: 124.74312898464551 },

  // =========================
  // CLUSTER 3
  // =========================
{ id: 'alae', name: 'VELOX ENERGY ALAE', cluster: 'cluster-3', mapsUrl: 'https://maps.app.goo.gl/9EQUrRe5zxVNrjv88', lat: 8.42474884630801, lng: 124.81282791871493 },
{ id: 'lagonglong', name: 'VELOX ENERGY LAGONGLONG', cluster: 'cluster-3', mapsUrl: 'https://maps.app.goo.gl/4c7969j4YEkWRtHm7', lat: 8.80111905368162, lng: 124.78710609988283 },
{ id: 'bayugan', name: 'VELOX ENERGY BAYUGAN', cluster: 'cluster-3', mapsUrl: 'https://maps.app.goo.gl/4BLESeaudjqCYiRT7', lat: 8.713876057423017, lng: 125.75622280563586 },
{ id: 'butuan-bayanihan', name: 'VELOX ENERGY BUTUAN BAYANIHAN', cluster: 'cluster-3', mapsUrl: 'https://maps.app.goo.gl/Q4WocM52SmT2tyN58', lat: 8.940143784655486, lng: 125.5245917226933 },
{ id: 'cabuyoan', name: 'VELOX ENERGY CABUYOAN', cluster: 'cluster-3', mapsUrl: 'https://maps.app.goo.gl/3isqNrRfUx1vXMcB7', lat: 8.81865253493253, lng: 125.10277511137156 },
{ id: 'balingasag', name: 'VELOX ENERGY- BALINGASAG', cluster: 'cluster-3', mapsUrl: 'https://maps.app.goo.gl/Bdju3QQ8nMJ5afB99', lat: 8.752213879773175, lng: 124.78153695755145 },
{ id: 'barangay-22', name: 'VELOX ENERGY BARANGAY 22', cluster: 'cluster-3', mapsUrl: 'https://maps.app.goo.gl/5qJ2kLED4TruXZHn8', lat: 8.825875935081248, lng: 125.11048354991644 },

  // =========================
  // CLUSTER 4
  // =========================
  { id: 'baroy', name: 'VELOX ENERGY BAROY', cluster: 'cluster-4', mapsUrl: 'https://maps.app.goo.gl/t9sKa8rR93Wc5HRk7', lat: 8.009315901288778, lng: 123.78233028678035 },
  { id: 'tangub', name: 'VELOX ENERGY TANGUB', cluster: 'cluster-4', mapsUrl: 'https://maps.app.goo.gl/TJxjMbWhR1MRb98d9', lat: 8.065174047323811, lng: 123.74663276115196 },
  { id: 'maigo-dealer', name: 'MAIGO- DEALER', cluster: 'cluster-4', mapsUrl: 'https://maps.app.goo.gl/qdhURU1o5P4PRF5A8', lat: 8.150927602563158, lng: 123.94594760016993 },
  { id: 'tubod-bulod', name: 'TUBOD BULOD- DEALER', cluster: 'cluster-4', mapsUrl: 'https://maps.app.goo.gl/Gbm78JoCRRmDhgsz8', lat: 8.050265581810933, lng: 123.80443019508547 },
  { id: 'abaga-dealer', name: 'ABAGA- DEALER', cluster: 'cluster-4', mapsUrl: 'https://maps.app.goo.gl/uUXSKnsffx9ugUug6', lat: 7.94009024795368, lng: 123.77500513515419 },
  { id: 'mahayahay', name: 'VELOX ENERGY MAHAYAHAY', cluster: 'cluster-4', mapsUrl: 'https://maps.app.goo.gl/jKjbnQZvbXNpLu9X9', lat: 8.22304061871477, lng: 124.24358346471779 },
  { id: 'dalipuga', name: 'VELOX ENERGY DALIPUGA', cluster: 'cluster-4', mapsUrl: 'https://maps.app.goo.gl/eoqiP8vXwPgFC2hQ6', lat: 8.239048619419872, lng: 124.2444193189691 },
  { id: 'dapaon', name: 'VELOX ENERGY DAPAON', cluster: 'cluster-4', mapsUrl: 'https://maps.app.goo.gl/mCJ4twEc1n5GJvyq6', lat: 8.241767923649185, lng: 123.00001636559331 },

  // =========================
  // CLUSTER 5
  // =========================
  { id: 'katipunan', name: 'VELOX ENERGY KATIPUNAN', cluster: 'cluster-5', mapsUrl: 'https://maps.app.goo.gl/aDUMq4pae1LmKkGq8', lat: 8.51101892391601, lng: 123.28989733869918 },
  { id: 'kapatagan', name: 'VELOX ENERGY KAPATAGAN', cluster: 'cluster-5', mapsUrl: 'https://maps.app.goo.gl/upvC7AjskNoRvJm1A', lat: 7.894024501202654, lng: 123.76713491861994 },
  { id: 'disud', name: 'VELOX ENERGY DISUD', cluster: 'cluster-5', mapsUrl: 'https://maps.app.goo.gl/1rs2CfxmzzdLuXEB8', lat: 8.250494591782445, lng: 123.00269332355116 },
  { id: 'sicayab', name: 'VELOX ENERGY SICAYAB', cluster: 'cluster-5', mapsUrl: 'https://maps.app.goo.gl/ExTA18KLkHGNHU5U9', lat: 8.607712916134794, lng: 123.34743475393856 },
  { id: 'olingan', name: 'VELOX ENERGY OLINGAN', cluster: 'cluster-5', mapsUrl: 'https://maps.app.goo.gl/Drszwz5Zj93EcJdJA', lat: 8.531081459122682, lng: 123.3178039380674 },
  { id: 'aurora', name: 'VELOX ENERGY AURORA', cluster: 'cluster-5', mapsUrl: 'https://maps.app.goo.gl/unUoi8vgPQByWXkt9', lat: 7.95849619938560, lng:  123.5780305068037 },

  // =========================
  // CLUSTER 6
  // =========================
  { id: 'hagkol', name: 'VELOX ENERGY HAGKOL', cluster: 'cluster-6', mapsUrl: 'https://maps.app.goo.gl/EPFViE7kdqUH4BzCA', lat: 7.918685076687105, lng: 125.09176687586223 },
  { id: 'batangan', name: 'VELOX ENERGY BATANGAN', cluster: 'cluster-6', mapsUrl: 'https://maps.app.goo.gl/Kr51XiPWP9yMe65K7', lat: 7.903652041714497, lng: 125.11428054883001 },
  { id: 'anahawon', name: 'VELOX ENERGY ANAHAWON', cluster: 'cluster-6', mapsUrl: 'https://maps.app.goo.gl/A322sbLHbAjjGvN48', lat: 7.778570032147268, lng: 125.00950893261017 },
  { id: 'north-pob', name: 'VELOX ENERGY NORTH POB', cluster: 'cluster-6', mapsUrl: 'https://maps.app.goo.gl/wqBDqBipvjTQ5p1Z6', lat: 7.769716353619045, lng: 124.99337802766892 },
  { id: 'south-pob-2', name: 'VELOX ENERGY SOUTH POB 2', cluster: 'cluster-6', mapsUrl: 'https://maps.app.goo.gl/ui8zKmQVRvix2BBo7', lat: 7.758373755654983, lng: 125.0049268352425 },
  { id: 'south-pob-1', name: 'VELOX ENERGY SOUTH POB 1', cluster: 'cluster-6', mapsUrl: 'https://maps.app.goo.gl/HzJQQvxyHoMcbRHg8', lat: 7.751704371683283, lng: 125.00765840310896 },
  { id: 'casisang', name: 'VELOX ENERGY CASISANG', cluster: 'cluster-6', mapsUrl: 'https://maps.app.goo.gl/2kSip4brzUgwzvEx8', lat: 8.133623257410937, lng: 125.12709812598307 },

  // =========================
  // CLUSTER 7
  // =========================
  { id: 'pob-quezon', name: 'VELOX ENERGY POB QUEZON', cluster: 'cluster-7', mapsUrl: 'https://maps.app.goo.gl/2YLW1SmqZ4EixzpQA', lat: 7.725820342584735, lng: 125.10457926356926 },
  { id: 'pangantucan', name: 'VELOX ENERGY PANGANTUCAN', cluster: 'cluster-7', mapsUrl: 'https://maps.app.goo.gl/WzNHLxt3CJrb35bc8', lat: 7.831309668767789, lng: 124.8283486811497 },
  { id: 'kalilangan', name: 'VELOX ENERGY KALILANGAN', cluster: 'cluster-7', mapsUrl: 'https://maps.app.goo.gl/mYPd35iq6YXagQNJ7', lat: 7.748419198250632, lng: 124.75023824716997 },
  { id: 'quezon-1-libertad', name: 'VELOX ENERGY QUEZON 1 (LIBERTAD)', cluster: 'cluster-7', mapsUrl: 'https://maps.app.goo.gl/4wLrdRnR4TNqt8HQA', lat: 7.7177729165398885, lng: 125.11130911391045 },
  { id: 'damulog-dealer', name: 'DAMULOG- DEALER', cluster: 'cluster-7', mapsUrl: 'https://maps.app.goo.gl/eGBV9RX2bQehCV7W7', lat: 7.482483427695034, lng: 124.94322558706352 },
  { id: 'kibawe-dealer', name: 'KIBAWE-DEALER', cluster: 'cluster-7', mapsUrl: 'https://maps.app.goo.gl/NeN4UjvbnLvLXbkn8', lat: 7.577305773154336, lng: 124.99414841564369 },

  // =========================
  // CLUSTER 8
  // =========================
  { id: 'new-carmen', name: 'VELOX ENERGY NEW CARMEN', cluster: 'cluster-8', mapsUrl: 'https://maps.app.goo.gl/gdJqPj5AZN5CVNZy6', lat: 6.6736471930341414, lng: 124.68468245397347 },
  { id: 'san-pablo-tacurong-1', name: 'VELOX ENERGY SAN PABLO (TACURONG 1)', cluster: 'cluster-8', mapsUrl: 'https://maps.app.goo.gl/he5PSGSmggdmkuB78', lat: 6.689927665516794, lng: 124.6826393656857 },
  { id: 'apopong', name: 'VELOX ENERGY APOPONG', cluster: 'cluster-8', mapsUrl: 'https://maps.app.goo.gl/RUBdbC2xAjWvqsyJ7', lat: 6.123729508782698, lng: 125.14463777766613 },
  { id: 'maitum', name: 'VELOX ENERGY MAITUM', cluster: 'cluster-8', mapsUrl: 'https://maps.app.goo.gl/agiMqjCt1Q3u7RzDA', lat: 6.0610679082750485, lng: 124.49567379929584 },
  { id: 'san-roque', name: 'VELOX ENERGY SAN ROQUE', cluster: 'cluster-8', mapsUrl: 'https://maps.app.goo.gl/8BTGJ752MnVF2usS6', lat: 6.629389191057144, lng: 124.59376802760076 },
  { id: 'mlang', name: 'VELOX ENERGY MLANG', cluster: 'cluster-8', mapsUrl: 'https://maps.app.goo.gl/7vDM2S2T1RpxPRbz7', lat: 6.957637529866891, lng: 124.8888532674922 },
  { id: 'sto-nino', name: 'VELOX ENERGY STO NINO', cluster: 'cluster-8', mapsUrl: 'https://maps.app.goo.gl/aJD4K5BmokR7Xtjf7', lat: 6.435690786942978, lng: 124.67564131140043 },
];



const clusterStyles: Record<
  ClusterId,
  { label: string; color: string; soft: string }
> = {
  'cluster-1': { label: 'Cluster 1', color: '#7C3AED', soft: '#EDE9FE' },
  'cluster-2': { label: 'Cluster 2', color: '#16A34A', soft: '#DCFCE7' },
  'cluster-3': { label: 'Cluster 3', color: '#E11D48', soft: '#FFE4E6' },
  'cluster-4': { label: 'Cluster 4', color: '#757575', soft: '#EEEEEE' },
  'cluster-5': { label: 'Cluster 5', color: '#0288D1', soft: '#E1F5FE' },
  'cluster-6': { label: 'Cluster 6', color: '#E65100', soft: '#FBE9E7' },
  'cluster-7': { label: 'Cluster 7', color: '#558B2F', soft: '#F1F8E9' },
  'cluster-8': { label: 'Cluster 8', color: '#F9A825', soft: '#FFFDE7' },
};


const makePinIcon = (color: string) =>
  L.divIcon({
    className: '',
    html: `<div style="width:30px;height:30px;border:3px solid white;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};box-shadow:0 2px 8px #0003;display:flex;align-items:center;justify-content:center"><span style="transform:rotate(45deg);width:7px;height:7px;border-radius:50%;background:white"></span></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
  });

function ClusteredMarkers({ stations, onSelect }: { stations: Station[]; onSelect: (station: Station) => void }) {
  const map = useMap();

  useEffect(() => {
    const clusterLayer = new MarkerClusterGroup({
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      maxClusterRadius: 48,
      iconCreateFunction: (cluster: any) => {
const childMarkers = cluster.getAllChildMarkers();
const clusterId = childMarkers[0]?.options.clusterId as ClusterId;
const color = clusterStyles[clusterId]?.color ?? '#6D28D9';
        return L.divIcon({
          html: `<div style="background:${color};color:#fff;border:3px solid #fff;border-radius:999px;width:42px;height:42px;display:flex;align-items:center;justify-content:center;font-weight:800;box-shadow:0 2px 9px #0003">${cluster.getChildCount()}</div>`,
          className: '',
          iconSize: [42, 42],
        });
      },
    });

    stations.forEach((station) => {
      if (station.lat == null || station.lng == null) return;
      const color = clusterStyles[station.cluster].color;
      const marker = L.marker([station.lat, station.lng], {
        icon: makePinIcon(color),
        clusterId: station.cluster,
      } as any);
      marker.bindPopup(`<strong>${station.name}</strong><br/>${clusterStyles[station.cluster].label}`);
      marker.on('click', () => onSelect(station));
      clusterLayer.addLayer(marker);
    });

      map.addLayer(clusterLayer as unknown as L.Layer);

      return () => {
        map.removeLayer(clusterLayer as unknown as L.Layer);
      };
  }, [map, stations, onSelect]);

  return null;
}

      function MapResize({ fullscreen }: { fullscreen: boolean }) {
        const map = useMap();
        useEffect(() => {
          const timer = window.setTimeout(() => map.invalidateSize(), 120);
          return () => window.clearTimeout(timer);
        }, [map, fullscreen]);
        return null;
      }

function FlyToSelectedStation({
  station,
}: {
  station: Station | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!station || station.lat == null || station.lng == null) {
      return;
    }

    map.flyTo(
      [station.lat, station.lng],
      16,
      {
        animate: true,
        duration: 1.2,
      }
    );
  }, [map, station?.id, station?.lat, station?.lng]);

  return null;
}

function MapContents({
  stations,
  onSelect,
  fullscreen,
  selectedStation,
}: {
  stations: Station[];
  onSelect: (station: Station) => void;
  fullscreen: boolean;
  selectedStation: Station | null;
}) {
  return (
    <MapContainer
      center={[8.4542, 124.6319]}
      zoom={10}
      minZoom={7}
      maxZoom={18}
      scrollWheelZoom
      className="h-full w-full"
    >
<TileLayer
  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
/>

<ClusteredMarkers
  stations={stations}
  onSelect={onSelect}
/>

<FlyToSelectedStation station={selectedStation} />

<MapResize fullscreen={fullscreen} />
    </MapContainer>
  );
}

  export const StationMap: React.FC = () => {
  const MAP_TO_DASHBOARD_STATION: Record<string, string> = {
    'agusan-1': 'VLX-AG1',
    'agusan-2': 'VLX-AG2',
  };

  const DASHBOARD_TO_MAP_STATION: Record<string, string> = {
    'VLX-AG1': 'agusan-1',
    'VLX-AG2': 'agusan-2',
  };
  const { selectedStation: dashboardStation, setSelectedStation: setDashboardStation } =
  useOutletContext<VisaOutletContext>();
  const [fullscreen, setFullscreen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedCluster, setSelectedCluster] = useState<'all' | ClusterId>('all');
  const [selectedStation, setSelectedStation] = useState<Station | null>(null);
const dashboardMapStationId = DASHBOARD_TO_MAP_STATION[dashboardStation];

useEffect(() => {
  if (dashboardStation === 'All Stations') {
    setSelectedStation(null);
    return;
  }

  const matchingStation = STATIONS.find(
    (station) => station.id === dashboardMapStationId
  );

  if (matchingStation) {
    setSelectedStation(matchingStation);
  }
}, [dashboardStation, dashboardMapStationId]);

const handleStationSelect = (station: Station): void => {
  setSelectedStation(station);

  const dashboardId = MAP_TO_DASHBOARD_STATION[station.id];

  if (dashboardId) {
    setDashboardStation(dashboardId);
  }
};

  const filteredStations = useMemo(
    () =>
      STATIONS.filter((station) => {
        const matchesCluster = selectedCluster === 'all' || station.cluster === selectedCluster;
        const matchesQuery = station.name.toLowerCase().includes(query.toLowerCase());
        return matchesCluster && matchesQuery;
      }),
    [query, selectedCluster],
  );

  const mappedCount = STATIONS.filter((station) => station.lat != null && station.lng != null).length;
  const map = (
    <div className="relative h-full min-h-[320px] overflow-hidden rounded-xl bg-[#EAF2F8]">
      <MapContents
  stations={filteredStations}
  onSelect={handleStationSelect}
  fullscreen={fullscreen}
  selectedStation={selectedStation}
/>
      {mappedCount === 0 && (
        <div className="absolute inset-x-4 bottom-4 z-[500] rounded-xl border border-[#DCE7F0] bg-white/95 p-3 shadow-lg backdrop-blur">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0A4B7F]" />
            <div>
              <p className="text-xs font-bold text-slate-800">Station directory loaded</p>
              <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
                Exact station pins will appear after verified coordinates are added. No station positions are estimated.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-full w-full bg-[#F4F8FC] px-2 py-3 font-sans text-[#173044] sm:px-3 sm:py-4">
      <section className="rounded-xl border border-[#DCE7F0] bg-white p-4 shadow-sm shadow-slate-900/[0.025] sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-[#E5F8F7] p-2.5 text-[#0A4B7F]">
              <MapPin className="h-[18px] w-[18px]" />
            </span>
            <div>
              <h2 className="text-[15px] font-bold text-[#073F78]">Velox Stations Map</h2>
              <p className="mt-0.5 text-[11px] text-slate-500">Station locations and cluster directory</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFullscreen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#C9DDED] bg-white px-3 py-2 text-xs font-bold text-[#0A4B7F] transition hover:bg-[#EEF6FC]"
          >
            <Maximize2 className="h-3.5 w-3.5 text-[#0A4B7F]" />
            View Larger Map
          </button>
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(260px,0.8fr)]">
          <div className="h-[420px]">{map}</div>

          <aside className="min-w-0 rounded-xl border border-[#DCE7F0] bg-[#F7FAFD] p-3">
            <div className="mb-3 flex items-center justify-between gap-1">
              <h3 className="text-xs font-bold text-[#073F78]">Station Clusters</h3>
              <span className="text-[10px] font-semibold text-slate-400">{STATIONS.length} stations</span>
            </div>

            <label className="mb-3 flex h-9 items-center gap-2 rounded-lg border border-[#D5E3EF] bg-white px-3 py-2 focus-within:border-[#0A4B7F] focus-within:ring-2 focus-within:ring-[#17D5D2]/20">
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search station..."
                className="w-full bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400"
              />
            </label>

            <div className="mb-2 grid grid-cols-9 gap-0.5">
              <button
                type="button"
                onClick={() => setSelectedCluster('all')}
                className={`rounded-md border px-2 py-2 text-[10px] font-bold leading-tight whitespace-nowrap transition ${selectedCluster === 'all' ? 'border-[#073F78] bg-[#073F78] text-white' : 'border-[#DCE7F0] bg-white text-slate-600 hover:bg-[#EEF6FC]'}`}
              >
                All
              </button>
              {(Object.keys(clusterStyles) as ClusterId[]).map((cluster) => (
                <button
                  key={cluster}
                  type="button"
                  onClick={() => setSelectedCluster(cluster)}
                  className="rounded-md px-2 py-2 text-[10px] font-bold leading-tight whitespace-nowrap"
                  style={{
                    background: selectedCluster === cluster ? clusterStyles[cluster].color : '#fff',
                    color: selectedCluster === cluster ? '#fff' : clusterStyles[cluster].color,
                  }}
                >
                  {`C${cluster.replace('cluster-', '')}`}
                </button>
              ))}
            </div>


<div className="max-h-[300px] space-y-3 overflow-y-auto pr-2">
  {(Object.keys(clusterStyles) as ClusterId[])
    .filter(
      (cluster) =>
        selectedCluster === 'all' ||
        selectedCluster === cluster
    )
    .map((cluster) => {
      const clusterStations = filteredStations.filter(
        (station) => station.cluster === cluster
      );

      if (clusterStations.length === 0) return null;

      return (
        <div key={cluster}>
          <div className="mb-2 flex items-center justify-between">
            <span
              className="text-[10px] font-extrabold uppercase tracking-wide"
              style={{ color: clusterStyles[cluster].color }}
            >
              {clusterStyles[cluster].label}
            </span>

            <span className="text-[10px] text-slate-400">
              {clusterStations.length} stations
            </span>
          </div>

          <div className="space-y-1">
            {clusterStations.map((station) => (
              <button
                key={station.id}
                type="button"
                onClick={() => handleStationSelect(station)}
                className={`flex w-full min-w-0 items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition ${selectedStation?.id === station.id ? 'border-[#C9DDED] bg-[#DCEBF8]' : 'border-transparent bg-white hover:border-[#DCE7F0] hover:bg-[#EEF6FC]'}`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{
                      background: clusterStyles[cluster].color,
                    }}
                  />

                  <span className={`truncate text-[10px] font-semibold ${selectedStation?.id === station.id ? 'text-[#073F78]' : 'text-slate-700'}`}>
                    {station.name}
                  </span>
                </span>

                {station.mapsUrl && (
                  <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" />
                )}
              </button>
            ))}
          </div>
        </div>
      );
    })}

  {filteredStations.length === 0 && (
    <p className="py-6 text-center text-xs text-slate-400">
      No stations match your search.
    </p>
  )}
</div>

          </aside>
        </div>

        {selectedStation && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C9DDED] bg-[#EAF3FA] p-3">
            <div>
              <p className="text-xs font-bold text-[#0A4B7F]">{selectedStation.name}</p>
              <p className="mt-0.5 text-[10px] text-slate-500">
                {clusterStyles[selectedStation.cluster].label} · {selectedStation.lat == null ? 'Coordinates pending verification' : `${selectedStation.lat}, ${selectedStation.lng}`}
              </p>
            </div>
            {selectedStation.mapsUrl && (
              <a
                href={selectedStation.mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9DDED] bg-white px-3 py-2 text-[10px] font-bold text-[#0A4B7F] transition hover:bg-[#EEF6FC]"
              >
                Open Google Maps <ExternalLink className="h-3 w-3" />
              </a>
            )}
            <button type="button" onClick={() => {setSelectedStation(null); setDashboardStation('All Stations');}} aria-label="Close station details" className="rounded-md p-1 text-slate-400 hover:bg-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </section>

      {fullscreen && (
        <div className="fixed inset-0 z-[1000] flex flex-col bg-[#F4F8FC] p-3 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#073F78]">Velox Stations Map</h2>
              <p className="text-xs text-slate-500">All station clusters</p>
            </div>
            <button
              type="button"
              onClick={() => setFullscreen(false)}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#073F78] px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#052F60]"
            >
              <Minimize2 className="h-3.5 w-3.5"/>
              Exit Fullscreen
            </button>
          </div>
          <div className="min-h-0 flex-1">{map}</div>
        </div>
      )}
    </div>
  );
};

export default StationMap;
