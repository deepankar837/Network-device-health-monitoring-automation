import os,json
from pathlib import Path

from flask import Flask, jsonify, request
from flask_cors import CORS

from src.device_inventory import load_devices, add_device
from src.connectivity import check_connectivity
from src.cli_parser import parse_interface_output

from src.validators import (
    validate_hostname,
    validate_device_version,
    validate_interface_status
)
from src.device_commands import execute_device_command
from concurrent.futures import ThreadPoolExecutor


app = Flask(__name__)
CORS(app)

PROJECT_ROOT = Path(__file__).resolve().parent
REPORTS_DIR = PROJECT_ROOT / "reports"
SAMPLE_OUTPUT_FILE = PROJECT_ROOT / "config" / "sample_device_output.txt"

# Commands permitted through the API.
ALLOWED_COMMANDS = {
    "show version",
    "show ip interface brief"
}


def get_health_results():
    """Get live ping results for all inventory devices."""
    devices = load_devices()

    def check_device(device):
        reachable = check_connectivity(device["host"])

        return {
            "name": device["name"],
            "host": device["host"],
            "device_type": device["device_type"],
            "reachable": reachable,
            "status": "Reachable" if reachable else "Unreachable"
        }

    with ThreadPoolExecutor(max_workers=10) as executor:
        results = list(executor.map(check_device, devices))

    return results


# 1. API health check
@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "message": "Network Device Health Monitoring API",
        "status": "running"
    })



# Add a device
@app.route("/api/devices", methods=["POST"])
def create_device():
    try:
        device = request.get_json()

        if not device:
            return jsonify({"error": "Device data is required"}), 400

        required_fields = [
            "name",
            "device_type",
            "host",
            "expected_hostname",
            "platform"
        ]

        for field in required_fields:
            if not device.get(field):
                return jsonify({
                    "error": f"{field} is required"
                }), 400

        allowed_types = ["router", "switch", "wlc", "access_point"]

        if device["device_type"] not in allowed_types:
            return jsonify({"error": "Invalid device type"}), 400

        add_device(device)

        return jsonify({
            "message": "Device added successfully",
            "device": device
        }), 201

    except ValueError as error:
        return jsonify({"error": str(error)}), 409

    except Exception as error:
        return jsonify({"error": str(error)}), 500
# Delete Device
@app.route("/api/devices/<device_name>", methods=["DELETE"])
def delete_device(device_name):
    inventory_path = Path(__file__).resolve().parent / "config" / "devices.json"

    with open(inventory_path, "r") as file:
        data = json.load(file)

    devices = data.get("devices", [])

    updated_devices = [
        device for device in devices
        if device["name"].lower() != device_name.lower()
    ]

    if len(updated_devices) == len(devices):
        return jsonify({"error": "Device not found"}), 404

    data["devices"] = updated_devices

    with open(inventory_path, "w") as file:
        json.dump(data, file, indent=4)

    return jsonify({
        "message": f"Device '{device_name}' deleted successfully"
    }), 200

# 2. Get all devices
@app.route("/api/devices", methods=["GET"])
def get_devices():
    devices = load_devices()

    return jsonify({
        "count": len(devices),
        "devices": devices
    })


# 3. Check connectivity of all devices
@app.route("/api/devices/health", methods=["GET"])
def get_device_health():
    results = get_health_results()

    return jsonify({
        "count": len(results),
        "results": results
    })
    


# 4. Get details of one device
@app.route("/api/devices/<device_name>", methods=["GET"])
def get_device_details(device_name):
    devices = load_devices()

    for device in devices:
        if device["name"].lower() == device_name.lower():
            return jsonify({
                "device": device
            })

    return jsonify({
        "error": "Device not found"
    }), 404


# 5. Get parsed interface information from sample CLI output
@app.route("/api/devices/interfaces", methods=["GET"])
def get_interfaces():
    if not SAMPLE_OUTPUT_FILE.exists():
        return jsonify({
            "error": "Sample CLI output file not found"
        }), 404

    output = SAMPLE_OUTPUT_FILE.read_text(encoding="utf-8")
    interfaces = parse_interface_output(output)

    return jsonify({
        "source": "sample_device_output.txt",
        "data_type": "sample",
        "count": len(interfaces),
        "interfaces": interfaces
    })


# 6. Get device health summary
@app.route("/api/devices/summary", methods=["GET"])
def get_device_summary():
    results = get_health_results()

    total = len(results)
    reachable = sum(1 for device in results if device["reachable"])
    unreachable = total - reachable

    return jsonify({
        "total_devices": total,
        "reachable": reachable,
        "unreachable": unreachable
    })


# 7. Validate device configuration
@app.route("/api/devices/validate", methods=["POST"])
def validate_device():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "A valid JSON request body is required"
        }), 400

    results = {}

    if "actual_hostname" in data and "expected_hostname" in data:
        results["hostname"] = validate_hostname(
            data["actual_hostname"],
            data["expected_hostname"]
        )

    if "output" in data and "expected_version" in data:
        results["software_version"] = validate_device_version(
            data["output"],
            data["expected_version"]
        )

    if "actual_status" in data and "expected_status" in data:
        results["interface_status"] = validate_interface_status(
            data["actual_status"],
            data["expected_status"]
        )

    if not results:
        return jsonify({
            "error": "Provide at least one complete validation pair"
        }), 400

    return jsonify({
        "validation_results": results,
        "overall_status": (
            "Passed" if all(results.values()) else "Failed"
        )
    })


# 8. Get available test reports
@app.route("/api/reports", methods=["GET"])
def get_reports():
    REPORTS_DIR.mkdir(exist_ok=True)

    report_files = [
        {
            "filename": file.name,
            "size_bytes": file.stat().st_size
        }
        for file in REPORTS_DIR.iterdir()
        if file.is_file()
    ]

    return jsonify({
        "count": len(report_files),
        "reports": report_files
    })


# 9. Execute an allowed CLI command on a configured real device
@app.route("/api/devices/command", methods=["POST"])
def run_device_command():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "A valid JSON request body is required"
        }), 400

    device_name = data.get("device_name")
    command = data.get("command")

    if not device_name or not command:
        return jsonify({
            "error": "device_name and command are required"
        }), 400

    if command not in ALLOWED_COMMANDS:
        return jsonify({
            "error": "Command is not allowed"
        }), 400

    devices = load_devices()

    device = next(
        (
            item for item in devices
            if item["name"].lower() == device_name.lower()
        ),
        None
    )

    if device is None:
        return jsonify({
            "error": "Device not found"
        }), 404

    platform = device.get("platform")

    if not platform or platform.lower() == "simulated":
        return jsonify({
            "error": "This device is simulated and cannot accept live SSH commands"
        }), 400

    username = os.environ.get("NETWORK_USERNAME")
    password = os.environ.get("NETWORK_PASSWORD")

    if not username or not password:
        return jsonify({
            "error": "Network credentials are not configured"
        }), 503

    output = execute_device_command(
        host=device["host"],
        device_type=platform,
        username=username,
        password=password,
        command=command
    )

    if output is None:
        return jsonify({
            "error": "Command execution failed"
        }), 502

    return jsonify({
        "device": device_name,
        "command": command,
        "output": output
    })


if __name__ == "__main__":
    app.run(debug=True)
