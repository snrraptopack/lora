import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet';
import type { LatLngExpression, LatLngBoundsExpression } from 'leaflet';

type DeviceStatus = 'online' | 'offline' | 'mesh';
type Connectivity = 'cloud' | 'node';

type Device = {
  id: string;
  battery: number; // percentage 0-100
  unit: string; // operational unit
  status: DeviceStatus;
  lastSeen: string; // ISO time
  location: { lat: number; lng: number };
  connectivity: Connectivity;
};

const initialDevices: Device[] = [
  {
    id: 'LORA-1001',
    battery: 92,
    unit: 'Pit A',
    status: 'online',
    lastSeen: new Date().toISOString(),
    location: { lat: -23.442, lng: 146.121 },
    connectivity: 'cloud',
  },
  {
    id: 'LORA-1002',
    battery: 48,
    unit: 'Pit B',
    status: 'mesh',
    lastSeen: new Date().toISOString(),
    location: { lat: -23.451, lng: 146.133 },
    connectivity: 'node',
  },
  {
    id: 'LORA-1003',
    battery: 17,
    unit: 'Crusher Line',
    status: 'offline',
    lastSeen: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
    location: { lat: -23.438, lng: 146.102 },
    connectivity: 'node',
  },
  {
    id: 'LORA-1004',
    battery: 66,
    unit: 'Pit A',
    status: 'online',
    lastSeen: new Date().toISOString(),
    location: { lat: -23.461, lng: 146.095 },
    connectivity: 'cloud',
  },
];

function formatTimeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m ago`;
}

function batteryColor(pct: number) {
  if (pct >= 70) return 'bg-emerald-500';
  if (pct >= 40) return 'bg-amber-400';
  return 'bg-red-500';
}

function statusBadgeColor(status: DeviceStatus) {
  switch (status) {
    case 'online':
      return 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200';
    case 'mesh':
      return 'bg-sky-100 text-sky-700 ring-1 ring-sky-200';
    default:
      return 'bg-red-100 text-red-700 ring-1 ring-red-200';
  }
}

export default function App() {
  const [devices, setDevices] = useState<Device[]>(initialDevices);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<DeviceStatus | 'all'>('all');
  const [unitFilter, setUnitFilter] = useState<string | 'all'>('all');

  // Simulate live updates
  useEffect(() => {
    const id = setInterval(() => {
      setDevices(prev => prev.map(d => {
        // Random drift for battery and status
        const batteryDrift = Math.max(0, Math.min(100, d.battery + (Math.random() < 0.4 ? -1 : 0)));
        let status = d.status;
        if (Math.random() < 0.02) {
          status = ['online', 'offline', 'mesh'][Math.floor(Math.random() * 3)] as DeviceStatus;
        }
        const lastSeen = status === 'offline' ? d.lastSeen : new Date().toISOString();
        return { ...d, battery: batteryDrift, status, lastSeen };
      }));
    }, 2500);
    return () => clearInterval(id);
  }, []);

  const stats = useMemo(() => {
    const total = devices.length;
    const online = devices.filter(d => d.status === 'online').length;
    const offline = devices.filter(d => d.status === 'offline').length;
    const avgBattery = Math.round(devices.reduce((a, b) => a + b.battery, 0) / Math.max(1, devices.length));
    return { total, online, offline, avgBattery };
  }, [devices]);

  const units = useMemo(() => Array.from(new Set(devices.map(d => d.unit))), [devices]);

  const filtered = useMemo(() => {
    return devices.filter(d => {
      const matchesQ = q.trim() === '' || d.id.toLowerCase().includes(q.toLowerCase()) || d.unit.toLowerCase().includes(q.toLowerCase());
      const matchesStatus = statusFilter === 'all' || d.status === statusFilter;
      const matchesUnit = unitFilter === 'all' || d.unit === unitFilter;
      return matchesQ && matchesStatus && matchesUnit;
    });
  }, [devices, q, statusFilter, unitFilter]);

  const [view, setView] = useState<'table' | 'map'>('table');
  const [selected, setSelected] = useState<Device | null>(null);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-10 border-b bg-white/80 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-indigo-500 to-sky-500 shadow ring-1 ring-black/10" />
              <div>
                <h1 className="text-lg font-semibold text-slate-900">LoRa Device Monitor</h1>
                <p className="text-xs text-slate-500">Fatigue Management — Mining Operations</p>
              </div>
            </div>
            <div className="hidden md:flex items-center gap-2">
              <span className="text-xs text-slate-500">On site</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">Live</span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 space-y-6">
        {/* Alerts */}
        <Alerts devices={devices} />

        {/* Stats */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total Devices" value={stats.total} iconBg="from-indigo-500 to-violet-500" />
          <StatCard label="Online" value={stats.online} iconBg="from-emerald-500 to-teal-500" />
          <StatCard label="Offline" value={stats.offline} iconBg="from-red-500 to-rose-500" />
          <StatCard label="Avg Battery" value={`${stats.avgBattery}%`} iconBg="from-amber-400 to-yellow-400" />
        </section>

        {/* Filters */}
        <section className="rounded-xl border bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 items-center gap-3">
              <input
                placeholder="Search by ID or unit…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="flex-1 rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <select
                className="rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as DeviceStatus | 'all')}
              >
                <option value="all">All statuses</option>
                <option value="online">Online</option>
                <option value="mesh">Mesh</option>
                <option value="offline">Offline</option>
              </select>
              <select
                className="rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={unitFilter}
                onChange={(e) => setUnitFilter(e.target.value as string | 'all')}
              >
                <option value="all">All units</option>
                {units.map(u => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-slate-100 p-1">
                <button
                  className={`rounded-md px-2 py-1 text-xs font-medium ${view === 'table' ? 'bg-white shadow ring-1 ring-slate-200' : ''}`}
                  onClick={() => setView('table')}
                >
                  Table
                </button>
                <button
                  className={`ml-1 rounded-md px-2 py-1 text-xs font-medium ${view === 'map' ? 'bg-white shadow ring-1 ring-slate-200' : ''}`}
                  onClick={() => setView('map')}
                >
                  Map
                </button>
              </div>
              <button
                onClick={() => exportCSV(filtered)}
                className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700"
              >
                Export CSV
              </button>
              <button className="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-slate-50">Refresh</button>
            </div>
          </div>
        </section>

        {view === 'table' ? (
          <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <Th>Device ID</Th>
                  <Th>Battery</Th>
                  <Th>Unit</Th>
                  <Th>Status</Th>
                  <Th>Connectivity</Th>
                  <Th>Location</Th>
                  <Th>Last Seen</Th>
                  <Th>Actions</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map(d => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <Td>
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-2.5 w-2.5 rounded-full bg-slate-300 ring-1 ring-slate-400/50" />
                        <div>
                          <div className="font-medium text-slate-900">{d.id}</div>
                          <div className="text-xs text-slate-500">Operational Unit: {d.unit}</div>
                        </div>
                      </div>
                    </Td>
                    <Td>
                      <div className="flex items-center gap-3">
                        <div className="relative h-2.5 w-32 rounded-full bg-slate-200">
                          <div className={`absolute inset-y-0 left-0 rounded-full ${batteryColor(d.battery)}`} style={{ width: `${d.battery}%` }} />
                        </div>
                        <span className="text-sm tabular-nums text-slate-700">{d.battery}%</span>
                      </div>
                    </Td>
                    <Td>
                      <div className="text-sm text-slate-700">{d.unit}</div>
                    </Td>
                    <Td>
                      <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${statusBadgeColor(d.status)}`}>
                        {d.status === 'mesh' ? 'Mesh Link' : d.status[0].toUpperCase() + d.status.slice(1)}
                      </span>
                    </Td>
                    <Td>
                      <div className="text-sm text-slate-700 capitalize">{d.connectivity}</div>
                    </Td>
                    <Td>
                      <div className="text-sm text-slate-700">
                        <a
                          className="text-indigo-600 hover:text-indigo-700"
                          href={`https://www.google.com/maps?q=${d.location.lat},${d.location.lng}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {d.location.lat.toFixed(3)}, {d.location.lng.toFixed(3)}
                        </a>
                      </div>
                    </Td>
                    <Td>
                      <div className="text-sm text-slate-700">{formatTimeAgo(d.lastSeen)}</div>
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <button className="rounded-md border px-2.5 py-1.5 text-xs hover:bg-slate-50">Ping</button>
                        <button onClick={() => setSelected(d)} className="rounded-md border px-2.5 py-1.5 text-xs hover:bg-slate-50">Details</button>
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : (
          <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
            <div className="h-[520px] w-full">
              <DeviceMap devices={filtered} />
            </div>
          </section>
        )}

        {/* Device drawer */}
        {selected && (
          <DeviceDrawer device={selected} onClose={() => setSelected(null)} />)
        }
      </main>
    </div>
  );
}

function Th({ children }: { children: ReactNode }) {
  return (
    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
      {children}
    </th>
  );
}

function Td({ children }: { children: ReactNode }) {
  return (
    <td className="px-4 py-3">
      {children}
    </td>
  );
}

function StatCard({ label, value, iconBg }: { label: string; value: number | string; iconBg: string }) {
  return (
    <div className="rounded-xl border bg-white p-4 shadow-sm">
      <div className="flex items-center gap-4">
        <div className={`h-10 w-10 rounded-lg bg-gradient-to-br ${iconBg} shadow ring-1 ring-black/10`} />
        <div>
          <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
          <div className="text-xl font-semibold text-slate-900">{value}</div>
        </div>
      </div>
    </div>
  );
}

function exportCSV(devs: Device[]) {
  const headers = ['id','battery','unit','status','connectivity','lat','lng','lastSeen'];
  const rows = devs.map(d => [d.id, d.battery, d.unit, d.status, d.connectivity, d.location.lat, d.location.lng, d.lastSeen]);
  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lora-devices-${new Date().toISOString().slice(0,19)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function Alerts({ devices }: { devices: Device[] }) {
  const lowBattery = devices.filter(d => d.battery < 20).length;
  const offline = devices.filter(d => d.status === 'offline').length;
  const node = devices.filter(d => d.connectivity === 'node').length;
  const cloud = devices.filter(d => d.connectivity === 'cloud').length;
  return (
    <section className="rounded-xl border bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700 ring-1 ring-amber-200">
          <span className="h-2 w-2 rounded-full bg-amber-500" /> Low battery: {lowBattery}
        </span>
        <span className="inline-flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">
          <span className="h-2 w-2 rounded-full bg-red-500" /> Offline: {offline}
        </span>
        <span className="inline-flex items-center gap-2 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-700 ring-1 ring-sky-200">
          <span className="h-2 w-2 rounded-full bg-sky-500" /> Node: {node}
        </span>
        <span className="inline-flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 ring-1 ring-emerald-200">
          <span className="h-2 w-2 rounded-full bg-emerald-500" /> Cloud: {cloud}
        </span>
      </div>
    </section>
  );
}

function DeviceMap({ devices }: { devices: Device[] }) {
  const center: LatLngExpression = devices.length
    ? [devices[0].location.lat, devices[0].location.lng]
    : [-23.442, 146.121];
  const bounds: LatLngBoundsExpression = devices.map(d => [d.location.lat, d.location.lng]) as unknown as LatLngBoundsExpression;
  return (
    <MapContainer center={center} zoom={12} style={{ height: '100%', width: '100%' }} scrollWheelZoom={true}>
      <TileLayer
        attribution='&copy; OpenStreetMap contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapAutoFit bounds={bounds} />
      {devices.map(d => (
        <CircleMarker
          key={d.id}
          center={[d.location.lat, d.location.lng]}
          radius={8}
          color={d.status === 'online' ? '#10b981' : d.status === 'mesh' ? '#0ea5e9' : '#ef4444'}
          fillOpacity={0.8}
        >
          <Popup>
            <div className="space-y-1">
              <div className="font-medium">{d.id}</div>
              <div className="text-xs text-slate-600">Unit: {d.unit}</div>
              <div className="text-xs text-slate-600">Battery: {d.battery}%</div>
              <div className="text-xs text-slate-600">Status: {d.status}</div>
              <div className="text-xs text-slate-600">Conn: {d.connectivity}</div>
              <div className="text-xs text-slate-600">Last: {formatTimeAgo(d.lastSeen)}</div>
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}

function MapAutoFit({ bounds }: { bounds: LatLngBoundsExpression }) {
  const map = useMap();
  useEffect(() => {
    if ((bounds as any).length) {
      map.fitBounds(bounds, { padding: [30, 30], maxZoom: 16 });
    }
  }, [bounds, map]);
  return null;
}

function DeviceDrawer({ device, onClose }: { device: Device; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <aside className="absolute right-0 top-0 h-full w-[380px] overflow-y-auto border-l bg-white shadow-xl">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div>
            <div className="text-sm text-slate-500">Device</div>
            <div className="text-lg font-semibold text-slate-900">{device.id}</div>
          </div>
          <button onClick={onClose} className="rounded-md border px-2.5 py-1.5 text-xs hover:bg-slate-50">Close</button>
        </div>
        <div className="space-y-4 p-4">
          <div className="grid grid-cols-2 gap-3">
            <Info label="Unit" value={device.unit} />
            <Info label="Battery" value={`${device.battery}%`} />
            <Info label="Status" value={device.status} />
            <Info label="Connectivity" value={device.connectivity} />
            <Info label="Last Seen" value={formatTimeAgo(device.lastSeen)} />
            <Info label="Location" value={`${device.location.lat.toFixed(3)}, ${device.location.lng.toFixed(3)}`} />
          </div>
          <div className="flex items-center gap-2">
            <button className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700">Ping device</button>
            <button className="rounded-md border px-3 py-2 text-sm font-medium hover:bg-slate-50">Set sample rate</button>
          </div>
        </div>
      </aside>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-white p-3 shadow-sm">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="text-sm font-medium text-slate-900">{value}</div>
    </div>
  );
}
