
import subprocess


def check_connectivity(host):

    # Validate input
    if not isinstance(host, str) or not host.strip():
        raise ValueError("Host must be a non-empty string")

    host = host.strip()

    try:
        result = subprocess.run(
            ["ping", "-n", "1", "-w", "2000", host],
            capture_output=True,
            text=True,
            timeout=5
        )

        return result.returncode == 0

    except subprocess.TimeoutExpired:
        return False
