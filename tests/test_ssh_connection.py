
import pytest

from unittest.mock import patch, Mock

from netmiko.exceptions import (
    NetmikoTimeoutException,
    NetmikoAuthenticationException
)

from src.ssh_client import check_ssh_connection


# Test successful SSH connection
@patch("src.ssh_client.ConnectHandler")
def test_ssh_connection_success(mock_connect):

    mock_connection = Mock()

    mock_connect.return_value = mock_connection

    result = check_ssh_connection(
        host="192.0.2.10",
        device_type="cisco_ios",
        username="test_user",
        password="test_password"
    )

    assert result is True

    mock_connection.disconnect.assert_called_once()


# Test SSH timeout
@patch("src.ssh_client.ConnectHandler")
def test_ssh_connection_timeout(mock_connect):

    mock_connect.side_effect = NetmikoTimeoutException(
        "Connection timed out"
    )

    result = check_ssh_connection(
        "192.0.2.10",
        "cisco_ios",
        "test_user",
        "test_password"
    )

    assert result is False


# Test invalid SSH credentials
@patch("src.ssh_client.ConnectHandler")
def test_ssh_authentication_failure(mock_connect):

    mock_connect.side_effect = NetmikoAuthenticationException(
        "Authentication failed"
    )

    result = check_ssh_connection(
        "192.0.2.10",
        "cisco_ios",
        "test_user",
        "wrong_password"
    )

    assert result is False


# Test missing connection details
@patch("src.ssh_client.ConnectHandler")
def test_invalid_ssh_input(mock_connect):

    with pytest.raises(ValueError):

        check_ssh_connection(
            "",
            "cisco_ios",
            "test_user",
            "test_password"
        )

    mock_connect.assert_not_called()
