
import subprocess
import platform


def check_connectivity(host):

    # Validate input
    if not isinstance(host, str) or not host.strip():
        raise ValueError("Host must be a non-empty string")

    host = host.strip()

    # Select command based on operating system
    if platform.system() == "Windows":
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