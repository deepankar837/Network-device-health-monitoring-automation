
from pathlib import Path

from src.cli_parser import parse_interface_output
from src.validators import validate_interface_status


def test_validate_all_interfaces():
    project_root = Path(__file__).resolve().parent.parent
    sample_file = project_root / "config" / "sample_device_output.txt"

    output = sample_file.read_text(encoding="utf-8")
    interfaces = parse_interface_output(output)

    assert len(interfaces) == 4

    for interface in interfaces:
        if interface["interface"] == "GigabitEthernet0/0":
            assert validate_interface_status(
                interface["status"], "up"
            ) is True

        if interface["interface"] == "GigabitEthernet0/1":
            assert validate_interface_status(
                interface["status"], "down"
            ) is True


def test_detect_interfaces_that_are_not_up():
    project_root = Path(__file__).resolve().parent.parent
    sample_file = project_root / "config" / "sample_device_output.txt"

    output = sample_file.read_text(encoding="utf-8")
    interfaces = parse_interface_output(output)

    down_interfaces = [
        interface["interface"]
        for interface in interfaces
        if interface["status"].lower() != "up"
    ]

    assert "GigabitEthernet0/1" in down_interfaces
    assert "GigabitEthernet0/2" in down_interfaces
