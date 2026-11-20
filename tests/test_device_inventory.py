from src.device_inventory import load_devices


def test_device_inventory_not_empty():

    devices = load_devices()

    assert len(devices) > 0


def test_all_device_types_present():

    devices = load_devices()

    device_types = [device["device_type"] for device in devices]

    assert "router" in device_types
    assert "switch" in device_types
    assert "wlc" in device_types
    assert "access_point" in device_types


def test_all_devices_have_required_fields():

    devices = load_devices()

    required_fields = [
        "name",
        "device_type",
        "host",
        "expected_hostname",
        "platform"
    ]

    for device in devices:

        for field in required_fields:

            assert field in device, (
                f"{device.get('name', 'Unknown')} "
                f"is missing field: {field}"
            )