import { useEffect, useState } from "react";
import axios from "axios";
import "./App.css";
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { Search, RefreshCw, Plus,Trash2 } from "lucide-react";

const API = "http://127.0.0.1:5000";

function App() {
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

const availabilityData = [
  { name: "Reachable", value: reachableCount },
  { name: "Unreachable", value: unreachableCount },
];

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
      <main className="dashboard">
        {/* Header */}
        <header className="dashboard-header">
          <div>
            <h1>Network Health Monitor</h1>
            <p>
              Monitor network devices, connectivity and interface status.
            </p>
          </div>
          <button
            className="button-74 refresh-action"
            onClick={fetchDashboardData}
            disabled={refreshing}
          >
            <span>{refreshing ? "Refreshing..." : "Refresh"}</span>

            <img
              src={refreshing ? "/icons/loading.gif" : "/icons/loading.png"}
              alt="Refresh"
              className="refresh-icon"
            />
          </button>
        </header>

        {/* Error Message */}
        {error && <div className="error-message">{error}</div>}

        {/* Dashboard Statistics */}
        <section className="stats-grid">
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
        <section className="panel performance-panel">
          <div className="panel-header">
            <div>
              <h2>Network Performance</h2>
              <p>Overview of device availability and packet loss.</p>
            </div>
          </div>

          <div className="performance-charts">
            <div className="chart-card">
              <h3>Device Availability</h3>

              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie
                    data={availabilityData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={60}
                    label
                  >
                    {availabilityData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={index === 0 ? "#22c55e" : "#ef4444"}
                      />
                    ))}
                  </Pie>

                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* Network Devices */}
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Network Devices</h2>
              <p>Click a device to view its details.</p>
            </div>


            <div className="device-actions">
              <button
                className="button-74"
                onClick={() => setShowAddDevice(!showAddDevice)}
              >
                {showAddDevice ? "Cancel" : "+ Add Device"}
              </button>

              <button
                className="button-74"
                onClick={exportDevicesCSV}
              >
                <img
                  src="/icons/Export_csv.png"
                  alt="Export CSV"
                  className="export-csv-icon"
                />
              </button>

              <button
                className="button-74"
                onClick={() => setShowTopology(!showTopology)}
              >
              <img
                src="/icons/show_topology.png"
                alt="Show Topology"
                className="topology-icon"
              />
                            </button>
            </div>

          </div>

          {/* Device Search and Filter */}
          <div className="device-toolbar">
            <input
              type="text"
              placeholder="Search by device name or IP address..."
              value={deviceSearch}
              onChange={(e) => setDeviceSearch(e.target.value)}
            />

<div className="device-type-dropdown">
  <button
    type="button"
    className="device-type-dropdown-button"
    onClick={() => setShowDeviceTypeDropdown(!showDeviceTypeDropdown)}
  >
    {deviceTypeFilter === "All"
      ? "All Device Types"
      : deviceTypeFilter === "access_point"
      ? "Access Point"
      : deviceTypeFilter.toUpperCase()}

    <span className={`dropdown-arrow ${showDeviceTypeDropdown ? "open" : ""}`}>
      ▼
    </span>
  </button>

  {showDeviceTypeDropdown && (
    <div className="device-type-dropdown-menu">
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
          <section className="panel topology-panel">
            <div className="panel-header">
              <div>
                <h2>Network Topology</h2>
                <p>
                  Automatically generated from your device inventory.
                </p>
              </div>
            </div>

            {(() => {
              const deviceGroups = [
                {
                  type: "router",
                  label: "Routers",
                  icon:"/icons/router.png",
                },
                {
                  type: "switch",
                  label: "Switches",
                  icon: "/icons/switch.webp",
                },
                {
                  type: "wlc",
                  label: "Wireless Controllers",
                  icon: "/icons/wlc.png",
                },
                {
                  type: "access_point",
                  label: "Access Points",
                  icon: "/icons/acesspoint.png",
                },
              ];

              const getDevices = (type) =>
                healthData.filter(
                  (device) => device.device_type?.toLowerCase() === type
                );

              const renderDevice = (device, icon) => (
                <div
                  className="topology-card"
                  key={device.name}
                  onClick={() => fetchDeviceDetails(device.name)}
                  title="Click to view device details"
                >
                 <div className="topology-icon">
                  <img src={icon} alt={device.device_type} />
                </div>

                  <div className="topology-info">
                    <strong>{device.name}</strong>
                    <span>{device.device_type}</span>
                    <small>{device.host}</small>
                  </div>

                  <span
                    className={`topology-status ${
                      device.reachable ? "online" : "offline"
                    }`}
                  >
                    {device.reachable ? "Reachable" : "Unreachable"}
                  </span>
                </div>
              );

              return (
                <div className="topology-tree">
                  {deviceGroups.map((group, index) => {
                    const devices = getDevices(group.type);

                    if (devices.length === 0) return null;

                    return (
                      <div className="topology-group" key={group.type}>
                        {index > 0 && (
                          <div className="topology-connector vertical-line" />
                        )}

                        <h3 className="topology-group-title">
                          {group.label} ({devices.length})
                        </h3>

                        <div className="topology-device-list">
                          {devices.map((device) =>
                            renderDevice(device, group.icon)
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {healthData.length === 0 && (
                    <p className="empty-state">
                      No devices available in inventory.
                    </p>
                  )}

                  <p className="topology-note">
                    Device information comes from the inventory and connectivity API.
                    Group order is illustrative, not a verified physical connection map.
                  </p>
                </div>
              );
            })()}
          </section>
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

<section className="panel connectivity-history-panel">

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
        <section className="panel interface-panel">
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

          <span>
            Last updated:{" "}
            {lastUpdated ? lastUpdated.toLocaleTimeString() : "Not updated yet"}
          </span>
        </footer>
      </main>
    </div>
  );
}

export default App;