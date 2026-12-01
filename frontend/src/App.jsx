import { useEffect, useRef, useState } from "react";
import axios from "axios";
import "./App.css";
import {
  Bar,
  BarChart,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChevronDown,
  Command,
  Download,
  FileText,
  History,
  LayoutDashboard,
  Maximize2,
  Menu,
  Moon,
  Network,
  Plus,
  RadioTower,
  RefreshCw,
  Router,
  Search,
  Server,
  Sun,
  Trash2,
  X,
  Cable,
  Wifi,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from "lucide-react";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:5000";

function App() {
  const [theme, setTheme] = useState(
    () => window.localStorage.getItem("network-health-theme") === "dark" ? "dark" : "light"
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("overview");
  const [healthData, setHealthData] = useState([]);
  const [interfaces, setInterfaces] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [connectivityHistory, setConnectivityHistory] = useState([]);

  // Device Details state
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [deviceDetails, setDeviceDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");

  // Interface filter state
  const [interfaceFilter, setInterfaceFilter] = useState("All");
 // Connectivity History
  const [showConnectivityHistory, setShowConnectivityHistory] = useState(false);

  // Device search and filter state
  const [deviceSearch, setDeviceSearch] = useState("");
  const [deviceTypeFilter, setDeviceTypeFilter] = useState("All");
  const [showDeviceTypeDropdown, setShowDeviceTypeDropdown] = useState(false);
  const [showTopology, setShowTopology] = useState(false);
  const [topologyClosing, setTopologyClosing] = useState(false);
  const [topologyZoom, setTopologyZoom] = useState(1);
  const [topologyPan, setTopologyPan] = useState({ x: 0, y: 0 });
  const topologyCanvasRef = useRef(null);
  const topologyDragRef = useRef(null);
  const topologyCloseTimerRef = useRef(null);

  const closeTopology = () => {
    if (topologyCloseTimerRef.current) {
      window.clearTimeout(topologyCloseTimerRef.current);
    }
    setTopologyClosing(true);
    topologyCloseTimerRef.current = window.setTimeout(() => {
      setShowTopology(false);
      setTopologyClosing(false);
      topologyCloseTimerRef.current = null;
    }, 180);
  };

  // Add Device form state
  const [showAddDevice, setShowAddDevice] = useState(false);

  const [newDevice, setNewDevice] = useState({
    name: "",
    device_type: "router",
    host: "",
    expected_hostname: "",
    platform: "cisco_ios",
  });

//
const reachableCount = healthData.filter(
  (device) => device.reachable
).length;

const unreachableCount = healthData.length - reachableCount;
const topologyLayoutKey = healthData
  .map((device) => `${device.name}:${device.device_type}:${device.host}`)
  .join("|");

const availabilityData = [
  { name: "Reachable", value: reachableCount },
  { name: "Unreachable", value: unreachableCount },
];

const deviceTypeData = [
  { name: "Routers", type: "router", count: 0, color: "var(--chart-router)" },
  { name: "Switches", type: "switch", count: 0, color: "var(--chart-switch)" },
  { name: "Wireless Controllers", type: "wlc", count: 0, color: "var(--chart-controller)" },
  { name: "Access Points", type: "access_point", count: 0, color: "var(--chart-access-point)" },
].map((deviceType) => ({
  ...deviceType,
  count: healthData.filter(
    (device) => device.device_type?.toLowerCase() === deviceType.type
  ).length,
}));

useEffect(() => {
  document.documentElement.dataset.theme = theme;
  window.localStorage.setItem("network-health-theme", theme);
}, [theme]);

useEffect(() => {
  if (!showTopology) return undefined;
  const stage = topologyCanvasRef.current;
  if (!stage) return undefined;

  const fitTopologyToStage = () => {
    const stage = topologyCanvasRef.current;
    const diagram = stage?.querySelector(".topology-diagram");
    if (!stage || !diagram) return;
    const scale = Math.min(
      1,
      (stage.clientWidth - 48) / diagram.offsetWidth,
      (stage.clientHeight - 48) / diagram.offsetHeight
    );
    setTopologyZoom(Math.max(0.3, scale));
    setTopologyPan({ x: 0, y: 0 });
  };
  let frame = window.requestAnimationFrame(fitTopologyToStage);
  const observer = new ResizeObserver(() => {
    window.cancelAnimationFrame(frame);
    frame = window.requestAnimationFrame(fitTopologyToStage);
  });
  observer.observe(stage);
  return () => {
    window.cancelAnimationFrame(frame);
    observer.disconnect();
  };
}, [showTopology, topologyLayoutKey]);

useEffect(() => {
  const sectionIds = [
    "overview",
    "network-performance",
    "network-devices",
    "connectivity-history",
    "interfaces",
  ];
  const sections = sectionIds
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  const observer = new IntersectionObserver(
    (entries) => {
      const visibleSections = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

      if (visibleSections[0]) {
        setActiveSection(
          visibleSections[0].target.dataset.navSection || visibleSections[0].target.id
        );
      }
    },
    { rootMargin: "-15% 0px -70% 0px", threshold: 0 }
  );

  sections.forEach((section) => observer.observe(section));
  return () => observer.disconnect();
}, []);

  // Fetch dashboard data
const fetchDashboardData = async () => {
  setRefreshing(true);
  setError("");

  try {
    const [healthResponse, interfaceResponse] = await Promise.all([
      axios.get(`${API}/api/devices/health`),
      axios.get(`${API}/api/devices/interfaces`),
    ]);

    setHealthData(healthResponse.data.results || []);
    const currentTime = new Date();

    setConnectivityHistory((previousHistory) => {
      const updatedHistory = [...previousHistory];

      (healthResponse.data.results || []).forEach((device) => {
        updatedHistory.push({
          deviceName: device.name,
          reachable: device.reachable,
          checkedAt: currentTime.toLocaleString(),
          timestamp: currentTime.getTime(),
        });
      });

      return updatedHistory.slice(-20);
    });
    setInterfaces(interfaceResponse.data.interfaces || []);
    setLastUpdated(new Date());
  } catch (err) {
    console.error("Dashboard API error:", err);

    setError(
      "Unable to fetch dashboard data. Make sure the Flask backend is running."
    );
  } finally {
    setLoading(false);
    setRefreshing(false);
  }
};

//Export CSV

const exportDevicesCSV = () => {
  const headers = [
    "Device Name",
    "Device Type",
    "IP Address",
    "Status",
  ];

  const rows = healthData.map((device) => [
    device.name,
    device.device_type,
    device.host,
    device.reachable ? "Online" : "Offline",
  ]);

  const csvContent = [
    headers.join(","),
    ...rows.map((row) => row.join(",")),
  ].join("\n");

  const blob = new Blob([csvContent], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "network_device_report.csv";
  link.click();

  URL.revokeObjectURL(url);
};


const handleAddDevice = async (event) => {
  event.preventDefault();

  try {
    const response = await axios.post(
      `${API}/api/devices`,
      newDevice
    );

    alert(response.data.message);

    setNewDevice({
      name: "",
      device_type: "router",
      host: "",
      expected_hostname: "",
      platform: "cisco_ios",
    });

    setShowAddDevice(false);

    await fetchDashboardData();

  } catch (error) {
    alert(
      error.response?.data?.error || "Failed to add device"
    );
  }
};

  // Automatically refresh dashboard every 30 seconds
  useEffect(() => {
    fetchDashboardData();

    const interval = setInterval(() => {
      fetchDashboardData();
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  // Fetch details of a selected device
  const fetchDeviceDetails = async (deviceName) => {
    setSelectedDevice(deviceName);
    setDeviceDetails(null);
    setDetailsError("");
    setDetailsLoading(true);

    try {
      const response = await axios.get(
        `${API}/api/devices/${encodeURIComponent(deviceName)}`
      );

      setDeviceDetails(response.data.device);
    } catch (err) {
      console.error("Device details API error:", err);
      setDetailsError("Unable to fetch device details.");
    } finally {
      setDetailsLoading(false);
    }
  };

  // Close Device Details panel
  const closeDeviceDetails = () => {
    setSelectedDevice(null);
    setDeviceDetails(null);
    setDetailsError("");
  };

const handleDeleteDevice = async () => {
  if (!selectedDevice) return;

  const confirmDelete = window.confirm(
    `Are you sure you want to delete ${selectedDevice}?`
  );

  if (!confirmDelete) return;

  try {
    await axios.delete(
      `${API}/api/devices/${encodeURIComponent(selectedDevice)}`
    );

    // Update dashboard immediately without full refresh
    setHealthData((prev) =>
      prev.filter((device) => device.name !== selectedDevice)
    );

    setConnectivityHistory((prev) =>
      prev.filter((item) => item.deviceName !== selectedDevice)
    );

    closeDeviceDetails();

    alert("Device deleted successfully!");
  } catch (error) {
    console.error("Error deleting device:", error);
    alert(error.response?.data?.error || "Failed to delete device.");
  }
};

  // Device statistics
  const totalDevices = healthData.length;

  const reachableDevices = healthData.filter(
    (device) => device.reachable === true
  ).length;

  const unreachableDevices = totalDevices - reachableDevices;

  // Interface statistics
  const interfaceUp = interfaces.filter(
    (item) =>
      item.status?.toLowerCase() === "up" &&
      item.protocol?.toLowerCase() === "up"
  ).length;

  const interfaceDown = interfaces.length - interfaceUp;

  const interfaceUpPercentage =
    interfaces.length > 0
      ? Math.round((interfaceUp / interfaces.length) * 100)
      : 0;

  // Filter interfaces
  const filteredInterfaces = interfaces.filter((item) => {
    const isUp =
      item.status?.toLowerCase() === "up" &&
      item.protocol?.toLowerCase() === "up";

    if (interfaceFilter === "Up") {
      return isUp;
    }

    if (interfaceFilter === "Down") {
      return !isUp;
    }

    return true;
  });

  // Filter network devices
const filteredDevices = healthData.filter((device) => {
  const searchText = deviceSearch.toLowerCase();

  const matchesSearch =
    device.name?.toLowerCase().includes(searchText) ||
    device.host?.toLowerCase().includes(searchText);

  const matchesType =
    deviceTypeFilter === "All" ||
    device.device_type?.toLowerCase() === deviceTypeFilter.toLowerCase();

  return matchesSearch && matchesType;
});

  return (
    <div className="app">
      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close navigation menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside id="main-navigation" className={`sidebar ${sidebarOpen ? "is-open" : ""}`} aria-label="Main navigation">
        <a
          className="sidebar-brand"
          href="#overview"
          onClick={() => {
            setActiveSection("overview");
            setSidebarOpen(false);
          }}
        >
          <span className="sidebar-logo" aria-hidden="true">
            <Command size={24} strokeWidth={2} />
          </span>
          <span className="sidebar-brand-copy">
            <strong>Network Health</strong>
            <span>MONITOR</span>
          </span>
        </a>

        <nav className="sidebar-nav">
          <p className="sidebar-section-label">Workspace</p>
          <a
            href="#overview"
            className={`sidebar-link ${activeSection === "overview" ? "active" : ""}`}
            aria-current={activeSection === "overview" ? "page" : undefined}
            onClick={() => {
              setActiveSection("overview");
              setSidebarOpen(false);
            }}
          >
            <LayoutDashboard size={17} aria-hidden="true" />
            <span>Overview</span>
          </a>
          <a
            href="#network-devices"
            className={`sidebar-link ${activeSection === "network-devices" ? "active" : ""}`}
            aria-current={activeSection === "network-devices" ? "page" : undefined}
            onClick={() => {
              setActiveSection("network-devices");
              setSidebarOpen(false);
            }}
          >
            <Server size={17} aria-hidden="true" />
            <span>Network Devices</span>
          </a>
          <a
            href="#connectivity-history"
            className={`sidebar-link ${activeSection === "connectivity-history" ? "active" : ""}`}
            aria-current={activeSection === "connectivity-history" ? "page" : undefined}
            onClick={() => {
              setActiveSection("connectivity-history");
              setSidebarOpen(false);
            }}
          >
            <History size={17} aria-hidden="true" />
            <span>Connectivity History</span>
          </a>
          <a
            href="#interfaces"
            className={`sidebar-link ${activeSection === "interfaces" ? "active" : ""}`}
            aria-current={activeSection === "interfaces" ? "page" : undefined}
            onClick={() => {
              setActiveSection("interfaces");
              setSidebarOpen(false);
            }}
          >
            <Cable size={17} aria-hidden="true" />
            <span>Interfaces</span>
          </a>

          <p className="sidebar-section-label sidebar-tools-label">Device tools</p>
          <button
            type="button"
            className="sidebar-link"
            onClick={() => {
              setShowAddDevice(true);
              setSidebarOpen(false);
            }}
          >
            <Plus size={17} aria-hidden="true" />
            <span>Add Device</span>
          </button>
          <button
            type="button"
            className="sidebar-link"
            onClick={() => {
              setTopologyClosing(false);
              setShowTopology(true);
              setSidebarOpen(false);
            }}
          >
            <Network size={17} aria-hidden="true" />
            <span>Network Topology</span>
          </button>
          <button
            type="button"
            className="sidebar-link"
            onClick={() => {
              exportDevicesCSV();
              setSidebarOpen(false);
            }}
          >
            <FileText size={17} aria-hidden="true" />
            <span>Export Report</span>
          </button>
          <span className="sidebar-spacer" />
          <div className="sidebar-status">
            <span className="sidebar-status-dot" aria-hidden="true" />
            <span>{refreshing ? "Updating network" : "Monitoring active"}</span>
          </div>
        </nav>
      </aside>

      <div className="dashboard-shell">
      <main className="dashboard">
        {/* Header */}
        <header className="dashboard-header">
          <div className="header-utility">
            <div className="header-utility-brand">
              <button
                type="button"
                className="sidebar-menu-toggle"
                aria-label={sidebarOpen ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={sidebarOpen}
                aria-controls="main-navigation"
                onClick={() => setSidebarOpen((open) => !open)}
              >
                {sidebarOpen ? <X size={19} /> : <Menu size={19} />}
              </button>
              <span className="header-mode-badge">
                <span className="header-mode-dot" aria-hidden="true" />
                Network monitor
              </span>
            </div>
            <div className="header-utility-actions">
              <span className="header-updated">
                Updated{" "}
                {lastUpdated ? lastUpdated.toLocaleTimeString() : "Waiting for data"}
              </span>
              <div className="header-actions">
                <button
                  type="button"
                  className="theme-toggle"
                  onClick={() => setTheme((currentTheme) => currentTheme === "light" ? "dark" : "light")}
                  aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
                  aria-pressed={theme === "dark"}
                  title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
                >
                  <span className={`theme-toggle-icon ${theme === "light" ? "is-visible" : ""}`} aria-hidden="true">
                    <Sun size={18} />
                  </span>
                  <span className={`theme-toggle-icon ${theme === "dark" ? "is-visible" : ""}`} aria-hidden="true">
                    <Moon size={18} />
                  </span>
                </button>
                <button
                  className="button-74 refresh-action"
                  onClick={fetchDashboardData}
                  disabled={refreshing}
                >
                  <RefreshCw
                    size={16}
                    aria-hidden="true"
                    className={refreshing ? "refresh-icon is-refreshing" : "refresh-icon"}
                  />
                  <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
                </button>
              </div>
            </div>
          </div>
          <div className="header-brand">
            <div className="header-logo" aria-hidden="true">
              <Network size={25} strokeWidth={1.8} />
            </div>
            <div className="header-copy">
              <h1>Network Health Monitor</h1>
              <p>
                Monitor network devices, connectivity and interface status.
              </p>
            </div>
          </div>
        </header>

        {/* Error Message */}
        {error && <div className="error-message">{error}</div>}

        {/* Dashboard Statistics */}
        <section className="stats-grid" id="overview">
          <div className="stat-card">
            <p className="stat-label">Total Devices</p>
            <h2>{totalDevices}</h2>
            <span>Devices in inventory</span>
          </div>

          <div className="stat-card">
            <p className="stat-label">Reachable Devices</p>
            <h2 className="success-text">{reachableDevices}</h2>
            <span>Responding to ping</span>
          </div>

          <div className="stat-card">
            <p className="stat-label">Unreachable Devices</p>
            <h2 className="danger-text">{unreachableDevices}</h2>
            <span>Not responding to ping</span>
          </div>

          <div className="stat-card">
            <p className="stat-label">Total Interfaces</p>
            <h2>{interfaces.length}</h2>
            <span>Interfaces in sample output</span>
          </div>
        </section>

        {/* Network Performance */}
        <section className="panel performance-panel" id="network-performance" data-nav-section="overview">
          <div className="panel-header">
            <div>
              <h2>Network Performance</h2>
              <p>Device reachability and inventory distribution by type.</p>
            </div>
          </div>

          <div className="performance-charts">
            <div className="chart-card">
              <h3>Device Availability</h3>

              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={availabilityData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={60}
                    label
                    isAnimationActive
                    animationDuration={800}
                    animationEasing="ease-out"
                  >
                    {availabilityData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={index === 0 ? "var(--chart-success)" : "var(--chart-danger)"}
                        stroke="var(--surface)"
                      />
                    ))}
                  </Pie>

                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--border)",
                      borderRadius: "10px",
                      color: "var(--text-primary)",
                    }}
                    itemStyle={{ color: "var(--text-primary)" }}
                    labelStyle={{ color: "var(--text-secondary)" }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card">
              <h3>Device Type Distribution</h3>

              <ResponsiveContainer width="100%" height={220}>
                <BarChart
                  data={deviceTypeData}
                  layout="vertical"
                  margin={{ top: 4, right: 12, bottom: 4, left: 6 }}
                >
                  <CartesianGrid
                    horizontal={false}
                    stroke="var(--border)"
                    strokeDasharray="3 3"
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fill: "var(--text-secondary)", fontSize: 12 }}
                    axisLine={{ stroke: "var(--border-strong)" }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={132}
                    tick={{ fill: "var(--text-secondary)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--surface-muted)", opacity: 0.55 }}
                    contentStyle={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--border)",
                      borderRadius: "10px",
                      color: "var(--text-primary)",
                    }}
                    itemStyle={{ color: "var(--text-primary)" }}
                    labelStyle={{ color: "var(--text-secondary)" }}
                    formatter={(value) => [value, "Devices"]}
                  />
                  <Legend />
                  <Bar
                    dataKey="count"
                    name="Devices"
                    radius={[0, 5, 5, 0]}
                    isAnimationActive
                    animationDuration={800}
                    animationEasing="ease-out"
                  >
                    {deviceTypeData.map((entry) => (
                      <Cell key={entry.type} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* Network Devices */}
        <section className="panel" id="network-devices">
          <div className="panel-header">
            <div>
              <h2>Network Devices</h2>
              <p>Click a device to view its details.</p>
            </div>


            <div className="device-actions">
              <button
                type="button"
                className="button-74 add-device-action"
                onClick={() => setShowAddDevice(!showAddDevice)}
                aria-label={showAddDevice ? "Cancel adding device" : "Add device"}
              >
                {showAddDevice ? <X size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
                <span>{showAddDevice ? "Cancel" : "Add Device"}</span>
              </button>

              <button
                type="button"
                className="button-74"
                onClick={exportDevicesCSV}
                aria-label="Export devices as CSV"
                title="Export devices as CSV"
              >
                <Download size={17} aria-hidden="true" />
                <span>Export CSV</span>
              </button>

              <button
                type="button"
                className="button-74"
                onClick={() => {
                  if (showTopology) {
                    closeTopology();
                  } else {
                    setTopologyClosing(false);
                    setShowTopology(true);
                  }
                }}
                aria-label={showTopology ? "Close network topology" : "View network topology"}
                title={showTopology ? "Close network topology" : "View network topology"}
              >
                <Network size={17} aria-hidden="true" />
                <span>Topology</span>
              </button>
            </div>

          </div>

          {/* Device Search and Filter */}
          <div className="device-toolbar">
            <label className="device-search">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search network devices"
                placeholder="Search by device name or IP address..."
                value={deviceSearch}
                onChange={(e) => setDeviceSearch(e.target.value)}
              />
            </label>

<div className="device-type-dropdown">
  <button
    type="button"
    className="device-type-dropdown-button"
    onClick={() => setShowDeviceTypeDropdown(!showDeviceTypeDropdown)}
    aria-expanded={showDeviceTypeDropdown}
    aria-haspopup="true"
  >
    {deviceTypeFilter === "All"
      ? "All Device Types"
      : deviceTypeFilter === "access_point"
      ? "Access Point"
      : deviceTypeFilter.toUpperCase()}

    <ChevronDown
      size={17}
      aria-hidden="true"
      className={`dropdown-arrow ${showDeviceTypeDropdown ? "open" : ""}`}
    />
  </button>

  {showDeviceTypeDropdown && (
    <div className="device-type-dropdown-menu" aria-label="Filter by device type">
      {[
        { label: "All Device Types", value: "All" },
        { label: "Router", value: "router" },
        { label: "Switch", value: "switch" },
        { label: "WLC", value: "wlc" },
        { label: "Access Point", value: "access_point" },
      ].map((option) => (
        <button
          type="button"
          key={option.value}
          aria-pressed={deviceTypeFilter === option.value}
          className={`device-type-option ${
            deviceTypeFilter === option.value ? "selected" : ""
          }`}
          onClick={() => {
            setDeviceTypeFilter(option.value);
            setShowDeviceTypeDropdown(false);
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  )}
</div>
          </div>

          {loading && healthData.length === 0 ? (
          <p className="empty-state">Loading devices...</p>
        ) : healthData.length === 0 ? (
          <p className="empty-state">No devices found.</p>
        ) : filteredDevices.length === 0 ? (
          <p className="empty-state">
            No matching devices found.
          </p>
        ) : (
          <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Device Name</th>
                    <th>Device Type</th>
                    <th>IP Address</th>
                    <th>Connectivity</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredDevices.map((device) => (
                    <tr
                      key={device.name}
                      className="clickable-row"
                      onClick={() => fetchDeviceDetails(device.name)}
                    >
                      <td>{device.name}</td>
                      <td>{device.device_type}</td>
                      <td className="ip-address">{device.host}</td>
                      <td>
                        <span
                          className={`status-badge ${
                            device.reachable ? "online" : "offline"
                          }`}
                        >
                          {device.reachable ? "Reachable" : "Unreachable"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        {/* Dynamic Network Topology */}
        {showTopology && (
          <div
            className={`modal-overlay topology-modal-overlay${topologyClosing ? " is-closing" : ""}`}
            onClick={closeTopology}
          >
          <section
            className="panel topology-panel topology-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="topology-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="panel-header topology-modal-header">
              <div className="topology-modal-heading">
                <h2 id="topology-modal-title">Network Topology</h2>
                <p>
                  Live inventory; displayed paths are illustrative, not verified physical links.
                </p>
              </div>
              <button
                type="button"
                className="modal-close topology-modal-close"
                onClick={closeTopology}
                aria-label="Close network topology"
              >
                &times;
              </button>
            </div>

            {(() => {
              const deviceGroups = [
                {
                  type: "router",
                  label: "Routers",
                  legendLabel: "Router",
                  deviceLabel: "Router",
                  icon: Router,
                  iconClass: "router",
                },
                {
                  type: "switch",
                  label: "Switches",
                  legendLabel: "Switch",
                  deviceLabel: "Switch",
                  icon: Network,
                  iconClass: "switch",
                },
                {
                  type: "wlc",
                  label: "Wireless Controllers",
                  legendLabel: "WLC",
                  deviceLabel: "Wireless controller",
                  icon: RadioTower,
                  iconClass: "controller",
                },
                {
                  type: "access_point",
                  label: "Access Points",
                  legendLabel: "AP",
                  deviceLabel: "Access point",
                  icon: Wifi,
                  iconClass: "access-point",
                },
              ];

              const getDevices = (type) =>
                healthData.filter(
                  (device) => device.device_type?.toLowerCase() === type
                );

              const populatedGroups = deviceGroups
                .map((group) => ({ ...group, devices: getDevices(group.type) }))
                .filter((group) => group.devices.length > 0);
              const maxDevicesInLayer = Math.max(
                1,
                ...populatedGroups.map((group) => group.devices.length)
              );
              const isNarrowTopology = window.innerWidth <= 480;
              const nodeWidth = isNarrowTopology
                ? 138
                : window.innerWidth <= 760
                  ? 160
                  : 184;
              const nodeHeight = 74;
              const nodeGap = isNarrowTopology ? 18 : window.innerWidth <= 760 ? 30 : 54;
              const layerGap = Math.min(
                162,
                Math.max(
                  92,
                  Math.floor(
                    (window.innerHeight - 130) /
                      Math.max(1, populatedGroups.length)
                  )
                )
              );
              const diagramWidth = Math.max(
                isNarrowTopology ? 340 : window.innerWidth <= 760 ? 640 : 740,
                maxDevicesInLayer * nodeWidth +
                  (maxDevicesInLayer - 1) * nodeGap +
                  40
              );
              const diagramHeight =
                Math.max(0, populatedGroups.length - 1) * layerGap +
                44 +
                nodeHeight +
                20;
              const positionedLayers = populatedGroups.map((group, layerIndex) => {
                const rowWidth =
                  group.devices.length * nodeWidth +
                  (group.devices.length - 1) * nodeGap;
                const startX = (diagramWidth - rowWidth) / 2;
                return {
                  ...group,
                  y: layerIndex * layerGap + 44,
                  nodes: group.devices.map((device, nodeIndex) => ({
                    device,
                    x: startX + nodeIndex * (nodeWidth + nodeGap),
                  })),
                };
              });
              const connections = positionedLayers.slice(0, -1).flatMap(
                (layer, layerIndex) => {
                  const nextLayer = positionedLayers[layerIndex + 1];
                  return nextLayer.nodes.map((target, targetIndex) => {
                    const sourceIndex =
                      nextLayer.nodes.length === 1
                        ? Math.floor((layer.nodes.length - 1) / 2)
                        : Math.round(
                            (targetIndex * (layer.nodes.length - 1)) /
                              (nextLayer.nodes.length - 1)
                          );
                    const source = layer.nodes[sourceIndex];
                    const sourceX = source.x + nodeWidth / 2;
                    const targetX = target.x + nodeWidth / 2;
                    const targetY = nextLayer.y;
                    const branchY =
                      layer.y +
                      nodeHeight +
                      (targetY - (layer.y + nodeHeight)) / 2;
                    return {
                      key: `${layer.type}-${sourceIndex}-${nextLayer.type}-${targetIndex}`,
                      path: `M ${sourceX} ${layer.y + nodeHeight} V ${branchY} H ${targetX} V ${targetY}`,
                    };
                  });
                }
              );

              const handleTopologyPointerDown = (event) => {
                if (event.target.closest("button")) return;
                topologyDragRef.current = {
                  pointerId: event.pointerId,
                  x: event.clientX,
                  y: event.clientY,
                  panX: topologyPan.x,
                  panY: topologyPan.y,
                };
                event.currentTarget.setPointerCapture(event.pointerId);
              };
              const handleTopologyPointerMove = (event) => {
                const drag = topologyDragRef.current;
                if (!drag || drag.pointerId !== event.pointerId) return;
                setTopologyPan({
                  x: drag.panX + event.clientX - drag.x,
                  y: drag.panY + event.clientY - drag.y,
                });
              };
              const handleTopologyPointerUp = (event) => {
                if (topologyDragRef.current?.pointerId === event.pointerId) {
                  topologyDragRef.current = null;
                }
              };
              const fitTopology = () => {
                const stage = topologyCanvasRef.current;
                const diagram = stage?.querySelector(".topology-diagram");
                if (!stage || !diagram) return;
                const scale = Math.min(
                  1,
                  (stage.clientWidth - 48) / diagram.offsetWidth,
                  (stage.clientHeight - 48) / diagram.offsetHeight
                );
                setTopologyZoom(Math.max(0.3, scale));
                setTopologyPan({ x: 0, y: 0 });
              };

              return (
                <div className="topology-workspace">
                  <div className="topology-toolbar" aria-label="Topology view controls">
                    <div className="topology-toolbar-hint">
                      <span className="topology-live-dot" />
                      {healthData.length} devices
                      <span className="topology-toolbar-divider" />
                      Drag to pan
                    </div>
                    <div className="topology-zoom-controls">
                      <button
                        type="button"
                        aria-label="Zoom out"
                        title="Zoom out"
                        onClick={() => setTopologyZoom((zoom) => Math.max(0.3, zoom - 0.1))}
                      >
                        <ZoomOut size={16} />
                      </button>
                      <span>{Math.round(topologyZoom * 100)}%</span>
                      <button
                        type="button"
                        aria-label="Zoom in"
                        title="Zoom in"
                        onClick={() => setTopologyZoom((zoom) => Math.min(1.8, zoom + 0.1))}
                      >
                        <ZoomIn size={16} />
                      </button>
                      <span className="topology-control-divider" />
                      <button
                        type="button"
                        aria-label="Reset topology view"
                        title="Reset view"
                        onClick={() => {
                          setTopologyZoom(1);
                          setTopologyPan({ x: 0, y: 0 });
                        }}
                      >
                        <RotateCcw size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label="Fit topology to screen"
                        title="Fit to screen"
                        onClick={fitTopology}
                      >
                        <Maximize2 size={15} />
                      </button>
                    </div>
                  </div>

                  <div
                    className="topology-canvas"
                    ref={topologyCanvasRef}
                    onPointerDown={handleTopologyPointerDown}
                    onPointerMove={handleTopologyPointerMove}
                    onPointerUp={handleTopologyPointerUp}
                    onPointerCancel={handleTopologyPointerUp}
                    onWheel={(event) => {
                      if (event.ctrlKey || event.metaKey) {
                        event.preventDefault();
                        setTopologyZoom((zoom) =>
                          Math.min(1.8, Math.max(0.3, zoom - event.deltaY * 0.001))
                        );
                      }
                    }}
                    aria-label="Interactive network topology diagram"
                  >
                    {positionedLayers.length > 0 ? (
                      <div
                        className="topology-diagram"
                        style={{
                          width: `${diagramWidth}px`,
                          height: `${diagramHeight}px`,
                          transform: `translate(calc(-50% + ${topologyPan.x}px), calc(-50% + ${topologyPan.y}px)) scale(${topologyZoom})`,
                        }}
                      >
                        <svg
                          className="topology-connections"
                          width={diagramWidth}
                          height={diagramHeight}
                          aria-hidden="true"
                        >
                          {connections.map((connection) => (
                            <path key={connection.key} d={connection.path} />
                          ))}
                        </svg>
                        {positionedLayers.map((layer) => {
                          const LayerIcon = layer.icon;
                          return (
                            <div
                              className={`topology-layer topology-layer-${layer.iconClass}`}
                              key={layer.type}
                              style={{ top: `${layer.y}px` }}
                            >
                              <div className="topology-layer-label">
                                <LayerIcon size={14} strokeWidth={2} />
                                <span>{layer.label}</span>
                                <span className="topology-layer-count">
                                  {layer.devices.length}
                                </span>
                              </div>
                              {layer.nodes.map(({ device, x }) => {
                                const DeviceIcon = layer.icon;
                                return (
                                  <button
                                    type="button"
                                    className={`topology-card topology-node-${layer.iconClass}`}
                                    key={device.name}
                                    style={{
                                      left: `${x}px`,
                                      width: `${nodeWidth}px`,
                                      height: `${nodeHeight}px`,
                                    }}
                                    onClick={() => {
                                      closeTopology();
                                      fetchDeviceDetails(device.name);
                                    }}
                                    title={`View details for ${device.name}`}
                                  >
                                    <span className="topology-icon" aria-hidden="true">
                                      <DeviceIcon size={21} strokeWidth={1.8} />
                                    </span>
                                    <span className="topology-info">
                                      <strong>{device.name}</strong>
                                      <small>{device.host}</small>
                                      <span>{layer.deviceLabel}</span>
                                    </span>
                                    <span
                                      className={`topology-status-dot ${
                                        device.reachable ? "online" : "offline"
                                      }`}
                                      aria-label={device.reachable ? "Reachable" : "Unreachable"}
                                      title={device.reachable ? "Reachable" : "Unreachable"}
                                    />
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="topology-empty-state">No devices available in inventory.</p>
                    )}
                  </div>

                  <div className="topology-footer">
                    <div className="topology-legend" aria-label="Topology legend">
                      {deviceGroups.map((group) => {
                        const LegendIcon = group.icon;
                        return (
                          <span className={`topology-legend-item topology-node-${group.iconClass}`} key={group.type}>
                            <LegendIcon size={14} />
                            {group.legendLabel}
                          </span>
                        );
                      })}
                      <span className="topology-legend-divider" />
                      <span className="topology-legend-item">
                        <i className="topology-status-dot online" /> Reachable
                      </span>
                      <span className="topology-legend-item">
                        <i className="topology-status-dot offline" /> Unreachable
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}
          </section>
          </div>
        )}

        {/* Device Details Panel */}

{selectedDevice && (
  <div
    className="modal-overlay"
    onClick={closeDeviceDetails}
  >
    <div
      className="add-device-modal details-modal"
      onClick={(e) => e.stopPropagation()}
    >
<div className="modal-header">
  <div>
    <h2>Device Details</h2>
    <p>Information for {selectedDevice}</p>
  </div>

  <div className="modal-header-actions">
    <button
      className="delete-device-button"
      onClick={handleDeleteDevice}
      title="Delete Device"
    >
      <Trash2 size={18} />
      Delete
    </button>

    <button
      className="modal-close"
      onClick={closeDeviceDetails}
    >
      &times;
    </button>
  </div>
</div>

      {detailsLoading ? (
        <p className="empty-state">
          Loading device details...
        </p>
      ) : detailsError ? (
        <p className="error-message">{detailsError}</p>
      ) : deviceDetails ? (
        <div className="details-grid">
          <div className="detail-item">
            <span>Device Name</span>
            <strong>{deviceDetails.name || "N/A"}</strong>
          </div>

          <div className="detail-item">
            <span>Device Type</span>
            <strong>{deviceDetails.device_type || "N/A"}</strong>
          </div>

          <div className="detail-item">
            <span>IP Address</span>
            <strong>{deviceDetails.host || "N/A"}</strong>
          </div>

          <div className="detail-item">
            <span>Hostname</span>
            <strong>
              {deviceDetails.expected_hostname || "N/A"}
            </strong>
          </div>

          <div className="detail-item">
            <span>Platform</span>
            <strong>{deviceDetails.platform || "N/A"}</strong>
          </div>
        </div>
      ) : null}
    </div>
  </div>
)}

        {/* Connectivity History */}
<section className="panel">


{showAddDevice && (
  <div
    className="modal-overlay"
    onClick={() => setShowAddDevice(false)}
  >
    <div
      className="add-device-modal"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="modal-header">
        <h2>Add New Network Device</h2>

        <button
          type="button"
          className="modal-close"
          onClick={() => setShowAddDevice(false)}
        >
          &times;
        </button>
      </div>

      <form onSubmit={handleAddDevice}>
        <div className="form-grid">
          <input
            type="text"
            placeholder="Device Name"
            value={newDevice.name}
            onChange={(e) =>
              setNewDevice({ ...newDevice, name: e.target.value })
            }
            required
          />

          <select
            value={newDevice.device_type}
            onChange={(e) =>
              setNewDevice({ ...newDevice, device_type: e.target.value })
            }
          >
            <option value="router">Router</option>
            <option value="switch">Switch</option>
            <option value="wlc">Wireless Controller</option>
            <option value="access_point">Access Point</option>
          </select>

          <input
            type="text"
            placeholder="IP Address"
            value={newDevice.host}
            onChange={(e) =>
              setNewDevice({ ...newDevice, host: e.target.value })
            }
            required
          />

          <input
            type="text"
            placeholder="Expected Hostname"
            value={newDevice.expected_hostname}
            onChange={(e) =>
              setNewDevice({
                ...newDevice,
                expected_hostname: e.target.value,
              })
            }
            required
          />

          <select
            value={newDevice.platform}
            onChange={(e) =>
              setNewDevice({ ...newDevice, platform: e.target.value })
            }
          >
            <option value="cisco_ios">Cisco IOS</option>
            <option value="simulated">Simulated</option>
          </select>
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="cancel-button"
            onClick={() => setShowAddDevice(false)}
          >
            Cancel
          </button>

          <button type="submit" className="button-74">
            Save Device
          </button>
        </div>
      </form>
    </div>
  </div>
)}

<section className="panel connectivity-history-panel" id="connectivity-history">

  <div className="panel-header">
    <div>
      <h2>Connectivity History</h2>
      <p>Recent connectivity checks for network devices.</p>
    </div>

    <button
      className="button-74 history-toggle"
      onClick={() =>
        setShowConnectivityHistory(!showConnectivityHistory)
      }
    >
      {showConnectivityHistory ? "Hide History ▲" : "View History ▼"}
    </button>
  </div>

  {showConnectivityHistory && (
    <>
      {connectivityHistory.length === 0 ? (
        <p className="empty-state">
          No connectivity history available. Click Refresh to start monitoring.
        </p>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Device Name</th>
                <th>Connectivity</th>
                <th>Checked At</th>
              </tr>
            </thead>

            <tbody>
              {[...connectivityHistory].reverse().map((item, index) => (
                <tr key={`${item.deviceName}-${item.timestamp}-${index}`}>
                  <td>{item.deviceName}</td>
                  <td>
                    <span
                      className={`status-badge ${
                        item.reachable ? "online" : "offline"
                      }`}
                    >
                      {item.reachable ? "Reachable" : "Unreachable"}
                    </span>
                  </td>
                  <td>{item.checkedAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )}
</section>
</section>

        {/* Interface Monitoring */}
        <section className="panel interface-panel" id="interfaces">
          <div className="panel-header">
            <div>
              <h2>Interface Monitoring</h2>
              <p>Interface status based on sample CLI output.</p>
            </div>

            <span className="sample-label">SAMPLE DATA</span>
          </div>

          {/* Interface Summary Cards */}
          <div className="interface-summary">
            <div className="interface-stat up-stat">
              <span>Interfaces Up</span>
              <h3>{interfaceUp}</h3>
            </div>

            <div className="interface-stat down-stat">
              <span>Interfaces Down</span>
              <h3>{interfaceDown}</h3>
            </div>

            <div className="interface-stat">
              <span>Total Interfaces</span>
              <h3>{interfaces.length}</h3>
            </div>
          </div>

          {/* Interface Availability */}
          <div className="availability-section">
            <div className="availability-heading">
              <span>Interface Availability</span>
              <strong>{interfaceUpPercentage}%</strong>
            </div>

            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${interfaceUpPercentage}%` }}
              />
            </div>
          </div>

          {/* Interface Filters */}
          <div className="interface-toolbar">
            <h3>Interface List</h3>

            <div className="filter-buttons">
              {["All", "Up", "Down"].map((filter) => (
                <button
                  key={filter}
                  className={`filter-button ${
                    interfaceFilter === filter ? "selected" : ""
                  }`}
                  onClick={() => setInterfaceFilter(filter)}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>

          {/* Interface Table */}
          {interfaces.length === 0 ? (
            <p className="empty-state">No interface data available.</p>
          ) : filteredInterfaces.length === 0 ? (
            <p className="empty-state">
              No {interfaceFilter.toLowerCase()} interfaces found.
            </p>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Interface</th>
                    <th>IP Address</th>
                    <th>Status</th>
                    <th>Protocol</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredInterfaces.map((item) => {
                    const isUp =
                      item.status?.toLowerCase() === "up" &&
                      item.protocol?.toLowerCase() === "up";

                    return (
                      <tr key={item.interface}>
                        <td>{item.interface}</td>
                        <td className="ip-address">
                          {item.ip_address || "N/A"}
                        </td>
                        <td>
                          <span
                            className={`status-badge ${
                              isUp ? "online" : "offline"
                            }`}
                          >
                            {item.status || "Unknown"}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`protocol-status ${
                              isUp ? "protocol-up" : "protocol-down"
                            }`}
                          >
                            {item.protocol || "Unknown"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Footer */}
        <footer className="footer">
          <p>
            Network Device Health Monitoring & Automation Framework
          </p>

        </footer>
      </main>
      </div>
    </div>
  );
}

export default App;