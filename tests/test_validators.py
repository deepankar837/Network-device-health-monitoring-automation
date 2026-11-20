
import pytest

from src.validators import (
    validate_hostname,
    validate_device_version,
    validate_interface_status
)


def test_hostname_match():
    assert validate_hostname("R1", "R1") is True


def test_hostname_mismatch():
    assert validate_hostname("R2", "R1") is False


def test_version_match():
    output = "Cisco IOS Software, Version 15.2"
    assert validate_device_version(output, "15.2") is True


def test_version_mismatch():
    output = "Cisco IOS Software, Version 15.2"
    assert validate_device_version(output, "17.3") is False


@pytest.mark.parametrize(
    "actual, expected, result",
    [
        ("up", "up", True),
        ("down", "up", False),
        ("UP", "up", True),
        ("administratively down", "down", False),
    ]
)
def test_interface_status(actual, expected, result):
    assert validate_interface_status(actual, expected) is result
