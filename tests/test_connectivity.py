
import subprocess
import pytest

from unittest.mock import patch, Mock

from src.connectivity import check_connectivity
from src.device_inventory import load_devices


# Test connectivity for every device
devices = load_devices()


@pytest.mark.parametrize(
    "device",
    devices,
    ids=[device["name"] for device in devices]
)
@patch("src.connectivity.subprocess.run")
def test_device_is_reachable(mock_run, device):

    mock_run.return_value = Mock(returncode=0)

    result = check_connectivity(device["host"])

    assert result is True

    # Verify correct IP was passed to ping
    mock_run.assert_called_once_with(
        ["ping", "-n", "1", "-w", "2000", device["host"]],
        capture_output=True,
        text=True,
        timeout=5
    )


# Test unreachable device
@patch("src.connectivity.subprocess.run")
def test_device_is_unreachable(mock_run):

    mock_run.return_value = Mock(returncode=1)

    result = check_connectivity("192.0.2.50")

    assert result is False


# Test timeout handling
@patch("src.connectivity.subprocess.run")
def test_device_connection_timeout(mock_run):

    mock_run.side_effect = subprocess.TimeoutExpired(
        cmd="ping",
        timeout=5
    )

    result = check_connectivity("192.0.2.60")

    assert result is False


# Test invalid host inputs
@pytest.mark.parametrize(
    "host",
    ["", "   ", None, 123]
)
@patch("src.connectivity.subprocess.run")
def test_invalid_host_input(mock_run, host):

    with pytest.raises(ValueError):
        check_connectivity(host)

    # Ping should not execute for invalid input
    mock_run.assert_not_called()
