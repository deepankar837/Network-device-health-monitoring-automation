
import pytest
from unittest.mock import patch, Mock

from netmiko.exceptions import (
    NetmikoTimeoutException,
    NetmikoAuthenticationException
)

from src.device_commands import execute_device_command


# Test successful command execution
@patch("src.device_commands.ConnectHandler")
def test_execute_command_success(mock_connect):

    mock_connection = Mock()

    mock_connection.send_command.return_value = (
        "Cisco IOS Software, Version 17.9"
    )

    mock_connect.return_value = mock_connection

    result = execute_device_command(
        "192.0.2.10",
        "cisco_ios",
        "test_user",
        "test_password",
        "show version"
    )

    assert "Cisco IOS" in result

    mock_connection.send_command.assert_called_once_with(
        "show version"
    )

    mock_connection.disconnect.assert_called_once()


# Test SSH timeout
@patch("src.device_commands.ConnectHandler")
def test_command_connection_timeout(mock_connect):

    mock_connect.side_effect = NetmikoTimeoutException(
        "Connection timed out"
    )

    result = execute_device_command(
        "192.0.2.10",
        "cisco_ios",
        "test_user",
        "test_password",
        "show version"
    )

    assert result is None


# Test authentication failure
@patch("src.device_commands.ConnectHandler")
def test_command_authentication_failure(mock_connect):

    mock_connect.side_effect = NetmikoAuthenticationException(
        "Authentication failed"
    )

    result = execute_device_command(
        "192.0.2.10",
        "cisco_ios",
        "test_user",
        "test_password",
        "show version"
    )

    assert result is None


# Test invalid command input
@patch("src.device_commands.ConnectHandler")
def test_invalid_command_input(mock_connect):

    with pytest.raises(ValueError):

        execute_device_command(
            "192.0.2.10",
            "cisco_ios",
            "test_user",
            "test_password",
            ""
        )

    mock_connect.assert_not_called()
