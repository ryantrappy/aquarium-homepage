"""Standalone Blender build for reef-caulastraea-mint."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from terrace_colony import build

build('reef-caulastraea-mint', 'candy')
