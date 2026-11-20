
from netmiko import ConnectHandler
from netmiko.exceptions import (
    NetmikoTimeoutException,
    NetmikoAuthenticationException
)


def check_ssh_connection(host, device_type, username, password):

    # Validate input
    if not all([
        host,
        device_type,
        username,
        password
    ]):
        raise ValueError("SSH connection details cannot be empty")

    connection = None

    try:

        connection = ConnectHandler(
            device_type=device_type,
            host=host,
            username=username,
            password=password,
            conn_timeout=5
        )

        return True

    except (
        NetmikoTimeoutException,
        NetmikoAuthenticationException,
        OSError
    ):
        return False

    finally:

        if connection is not None:
            connection.disconnect()
