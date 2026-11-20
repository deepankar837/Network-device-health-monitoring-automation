
from netmiko import ConnectHandler
from netmiko.exceptions import (
    NetmikoTimeoutException,
    NetmikoAuthenticationException
)


def execute_device_command(
    host,
    device_type,
    username,
    password,
    command
):

    if not all([host, device_type, username, password, command]):
        raise ValueError("Connection details and command are required")

    connection = None

    try:

        connection = ConnectHandler(
            device_type=device_type,
            host=host,
            username=username,
            password=password,
            conn_timeout=5
        )

        output = connection.send_command(command)

        return output

    except (
        NetmikoTimeoutException,
        NetmikoAuthenticationException,
        OSError
    ):
        return None

    finally:

        if connection is not None:
            connection.disconnect()
