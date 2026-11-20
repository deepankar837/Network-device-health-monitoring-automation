import json
from pathlib import Path


def load_devices():

    # Get project root directory
    project_root = Path(__file__).resolve().parent.parent

    # Locate devices.json
    inventory_path = project_root / "config" / "devices.json"

    # Open and read JSON file
    with open(inventory_path, "r") as file:
        data = json.load(file)

    # Return device list
    return data["devices"]


def add_device(device):
    project_root = Path(__file__).resolve().parent.parent
    inventory_path = project_root / "config" / "devices.json"

    with open(inventory_path, "r") as file:
        data = json.load(file)

    # Prevent duplicate device names
    for existing_device in data["devices"]:
        if existing_device["name"].lower() == device["name"].lower():
            raise ValueError("Device already exists")

    data["devices"].append(device)

    with open(inventory_path, "w") as file:
        json.dump(data, file, indent=4)

    return device



if __name__ == "__main__":

    devices = load_devices()

    for device in devices:
        print(device)