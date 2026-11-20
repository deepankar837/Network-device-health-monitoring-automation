
def validate_hostname(actual_hostname, expected_hostname):
    """Check whether the actual hostname matches the expected hostname."""
    if not actual_hostname or not expected_hostname:
        return False

    return actual_hostname.strip() == expected_hostname.strip()


def validate_device_version(output, expected_version):
    """Check whether the expected software version exists in command output."""
    if not output or not expected_version:
        return False

    return expected_version in output


def validate_interface_status(actual_status, expected_status):
    """Check whether the actual interface status matches the expected status."""
    if not actual_status or not expected_status:
        return False

    return actual_status.strip().lower() == expected_status.strip().lower()
