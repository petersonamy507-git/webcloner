"""
Oxylabs Amazon product lookup: POST the query and print the full response.

Run from the project folder:
    python3 backend/scripts/oxylabs_amazon_product.py                # ASIN B07FZ8S74R, ZIP 90210
    python3 backend/scripts/oxylabs_amazon_product.py B07FZ8S74R 90210

The Oxylabs username and password are read from the project's .env file
(OXYLABS_USERNAME / OXYLABS_PASSWORD), so they never end up in git.
"""
import os
import sys
from pathlib import Path
from pprint import pprint

import requests

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


def env(key: str) -> str:
    """A setting from the environment, or else from the .env file."""
    if os.environ.get(key):
        return os.environ[key].strip()
    if ENV_FILE.is_file():
        for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
            if line.startswith(f"{key}="):
                return line.split("=", 1)[1].strip().strip("'\"")
    return ""


username, password = env("OXYLABS_USERNAME"), env("OXYLABS_PASSWORD")
if not (username and password):
    sys.exit("Add OXYLABS_USERNAME and OXYLABS_PASSWORD to the .env file first.")

# Structure payload.
payload = {
    'source': 'amazon_product',
    'query': sys.argv[1] if len(sys.argv) > 1 else 'B07FZ8S74R',
    'geo_location': sys.argv[2] if len(sys.argv) > 2 else '90210',
    'parse': True,
}

# Get response.
response = requests.request(
    'POST',
    'https://realtime.oxylabs.io/v1/queries',
    auth=(username, password),
    json=payload,
)

# Print prettified response to stdout.
pprint(response.json())
