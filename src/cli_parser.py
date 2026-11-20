
import re


def parse_interface_output(output):
    """Parse Cisco 'show ip interface brief' command output."""

    if not output:
        return []

    interfaces = []

    pattern = (
        r"^(\S+)\s+"
        r"(\S+)\s+"
        r"(\S+)\s+"
        r"(\S+)\s+"
        r"(.+?)\s+"
        r"(\S+)$"
    )

    for line in output.splitlines():
        line = line.strip()

        if not line or line.startswith("Interface"):
            continue

        match = re.match(pattern, line)

        if match:
            interfaces.append({
                "interface": match.group(1),
                "ip_address": match.group(2),
                "ok": match.group(3),
                "method": match.group(4),
                "status": match.group(5).strip(),
                "protocol": match.group(6)
            })

    return interfaces
