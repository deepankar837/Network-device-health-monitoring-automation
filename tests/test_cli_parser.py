
from pathlib import Path

from src.cli_parser import parse_interface_output


def load_sample_output():
    project_root = Path(__file__).resolve().parent.parent
    sample_file = project_root / "config" / "sample_device_output.txt"

    return sample_file.read_text(encoding="utf-8")


def test_parse_interface_output():
    output = load_sample_output()

    interfaces = parse_interface_output(output)

    assert len(interfaces) == 4


def test_parse_interface_names():
    output = load_sample_output()

    interfaces = parse_interface_output(output)

    names = [interface["interface"] for interface in interfaces]

    assert "GigabitEthernet0/0" in names
    assert "GigabitEthernet0/1" in names
    assert "GigabitEthernet0/2" in names
    assert "Loopback0" in names


def test_parse_interface_ip_address():
    output = load_sample_output()

    interfaces = parse_interface_output(output)

    assert interfaces[0]["ip_address"] == "192.168.1.1"
    assert interfaces[3]["ip_address"] == "10.0.0.1"


def test_parse_interface_status():
    output = load_sample_output()

    interfaces = parse_interface_output(output)

    assert interfaces[0]["status"] == "up"
    assert interfaces[1]["status"] == "down"
    assert interfaces[2]["status"] == "administratively down"


def test_parse_empty_output():
    assert parse_interface_output("") == []


def test_parse_none_output():
    assert parse_interface_output(None) == []
