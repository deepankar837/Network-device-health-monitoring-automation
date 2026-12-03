import re
import subprocess
import platform
import math


def get_ping_metrics(host, count=4, timeout=2000):
    """Measure ping latency and packet loss on Windows and Linux."""

    if not host or count < 1 or timeout <= 0:
        raise ValueError("Invalid host, ping count or timeout")

    try:
        is_windows = platform.system().lower() == "windows"

        if is_windows:
            command = [
                "ping", "-n", str(count),
                "-w", str(timeout), host
            ]
        else:
            command = [
                "ping", "-c", str(count),
                "-W", str(math.ceil(timeout / 1000)), host
            ]

        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            timeout=(count * timeout / 1000) + 5
        )

        output = result.stdout

        if is_windows:
            responses = re.findall(
                r"Reply from .*?: bytes=\d+ time[=<](\d+)ms",
                output,
                re.IGNORECASE
            )
        else:
            responses = re.findall(
                r"time[=<]\s*(\d+(?:\.\d+)?)\s*ms",
                output,
                re.IGNORECASE
            )

        received = len(responses)

        packet_loss = round(
            ((count - received) / count) * 100, 2
        )

        response_times = [
            float(value) for value in responses
        ]

        return {
            "host": host,
            "packets_sent": count,
            "packets_received": received,
            "packet_loss_percent": packet_loss,
            "average_response_time_ms": (
                round(sum(response_times) / received, 2)
                if received else None
            ),
            "reachable": received > 0
        }

    except (subprocess.TimeoutExpired, OSError) as error:
        return {
            "host": host,
            "packets_sent": count,
            "packets_received": 0,
            "packet_loss_percent": 100.0,
            "average_response_time_ms": None,
            "reachable": False,
            "error": str(error)
        }

def check_connectivity(host):
    """Check device connectivity on Windows and Linux."""

    if not host:
        return False

    if platform.system().lower() == "windows":
        command = ["ping", "-n", "1", "-w", "2000", host]
    else:
        command = ["ping", "-c", "1", "-W", "2", host]

    try:
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            timeout=5
        )

        return result.returncode == 0

    except (subprocess.TimeoutExpired, OSError):
        return False