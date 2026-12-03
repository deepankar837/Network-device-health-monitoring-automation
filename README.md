# Network Device Health Monitoring & Automation Framework

A Python and React-based application for monitoring network device health, connectivity, and interface status through a centralized dashboard.

## Features
- Monitor device connectivity and availability.
- Add, delete, search, and filter network devices.
- View individual device details.
- Monitor interface status (Up/Down).
- Track connectivity history.
- Visualize device availability using charts.
- Display network topology by device type.
- Execute supported read-only network commands.
- Validate device information.
- Export device inventory to CSV.
- Automated testing using PyTest.

## Technology Stack
- **Frontend:** React.js, JavaScript, CSS
- **Backend:** Python, Flask
- **Automation:** Netmiko
- **Testing:** PyTest, pytest-html
- **Visualization:** Recharts
- **API Communication:** REST API, Axios
- **Data Storage:** JSON

## Setup

**Backend**
```bash
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

**Frontend**
```bash
cd frontend
npm install
npm run dev
```

**Run Tests**
```bash
pytest
```

## Project Structure
```text
├── config/
├── frontend/
├── src/
├── tests/
├── reports/
├── logs/
├── app.py
├── requirements.txt
└── README.md
```

**Note:** The project currently uses sample device data and simulated CLI output where physical network devices are unavailable.

## Author
**Deepankar Singh**

GitHub: https://github.com/deepankar837

Live Demo:- https://network-health-frontend-docker.onrender.com
